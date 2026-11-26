---
id: actuator-error-handling
title: Actuator and global exception handling
subject: spring
group: boot
order: 2
level: Core
frequency: high
tags: actuator, health, readiness, liveness, metrics, prometheus, controlleradvice, exception handling, problemdetail, validation, rest errors
summary: The Actuator endpoints that matter in production (and how to secure them), Kubernetes probes, and a clean @RestControllerAdvice design with ProblemDetail error responses.
---

## Actuator: what it is and why it exists

Spring Boot **Actuator** adds production-ready operational endpoints: is the app healthy, what are its metrics, what config and beans does it have, change a log level without a restart. It is how Kubernetes, load balancers and monitoring decide whether to send traffic or restart a pod.

Add `spring-boot-starter-actuator`. Endpoints live under `/actuator`. **By default only `health` is exposed over HTTP**; everything else must be opted in:

```yaml
management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,prometheus,loggers
  endpoint:
    health:
      show-details: when-authorized
      probes:
        enabled: true          # liveness and readiness groups
```

## The endpoints to know

| Endpoint | Purpose | Note |
| --- | --- | --- |
| `health` | Aggregate status (UP/DOWN) of DB, disk, brokers, custom indicators | Backs liveness/readiness probes |
| `health/liveness`, `health/readiness` | Is the process alive / ready for traffic | Used by Kubernetes probes |
| `metrics` | Micrometer metrics: JVM, HTTP, datasource pool, custom | `/actuator/prometheus` exposes them for Prometheus |
| `info` | Build and git info | Add `info.*` properties |
| `loggers` | View and **change log levels at runtime** (POST) | Great for live debugging |
| `env`, `configprops` | Resolved properties | **Sensitive**, restrict |
| `beans`, `mappings`, `conditions` | Bean graph, URL mappings, auto-config report | Debug aids |
| `threaddump`, `heapdump` | Thread dump / heap dump over HTTP | **Very sensitive**, restrict or disable |

**Liveness vs readiness:** *liveness* answers "should this process be restarted?" (keep it cheap; do not depend on the database or a dependency outage will restart every pod in a loop). *Readiness* answers "can it take traffic right now?" (can include dependencies; the pod is removed from the Service while not ready, but not restarted).

> [!WARNING]
> Never expose `env`, `heapdump`, `threaddump` or `configprops` to the internet. Put Actuator on a separate management port (`management.server.port`) or behind authentication, and expose only what you need.

**Custom health check:**

```java
@Component
class PaymentGatewayHealth implements HealthIndicator {
    private final PaymentClient client;
    PaymentGatewayHealth(PaymentClient client) { this.client = client; }

    @Override public Health health() {
        return client.ping() ? Health.up().build() : Health.down().withDetail("gateway", "unreachable").build();
    }
}
```

## Global exception handling

Without a strategy, exceptions leak stack traces and every controller invents its own error shape. Centralise it with **`@RestControllerAdvice`**: one class whose `@ExceptionHandler` methods translate exceptions into consistent HTTP responses for all controllers.

```mermaid
flowchart LR
  C["Controller or service throws"] --> D["DispatcherServlet<br/>HandlerExceptionResolvers"]
  D --> A["@RestControllerAdvice<br/>matching @ExceptionHandler"]
  A --> R["ProblemDetail JSON<br/>status, title, detail, extra fields"]
```

```java
@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {   // handles standard Spring MVC exceptions

    @ExceptionHandler(OrderNotFoundException.class)
    ProblemDetail notFound(OrderNotFoundException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        pd.setTitle("Order not found");
        pd.setProperty("orderId", ex.getOrderId());
        return pd;
    }

    @ExceptionHandler(PaymentFailedException.class)
    ResponseEntity<ProblemDetail> paymentFailed(PaymentFailedException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_ENTITY, "Payment could not be completed");
        pd.setProperty("code", "PAYMENT_DECLINED");
        pd.setProperty("retryable", ex.isRetryable());
        return ResponseEntity.unprocessableEntity().body(pd);
    }

    @ExceptionHandler(Exception.class)                      // last resort: never leak internals
    ProblemDetail unexpected(Exception ex) {
        log.error("Unhandled error", ex);                   // log once, with stack trace
        return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected error. Reference: " + MDC.get("traceId"));
    }
}
```

- **`ProblemDetail`** (Spring 6 / Boot 3) implements RFC 7807/9457 "problem details": a standard JSON error shape (`type`, `title`, `status`, `detail`, `instance` plus your own fields). Enable it for built-in exceptions with `spring.mvc.problemdetails.enabled=true`.
- **Validation:** `@Valid` on a `@RequestBody` throws `MethodArgumentNotValidException` (400). Map `BindingResult` field errors into a list of `{field, message}`.
- **Status codes:** 400 malformed/invalid input, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict (duplicate or optimistic lock), 422 valid syntax but business rule failed, 429 rate-limited, 5xx server fault.
- **Do not leak** stack traces or SQL. Do not log the same exception at every layer: log **once** where it is handled, with a correlation id the client can quote.
- `@ExceptionHandler` selection picks the **most specific** matching exception type. `@ControllerAdvice` can be scoped to packages or annotations.

## Real-world usage

- **Retry decisions by clients:** include `retryable` and an error `code` so the UI can say "try again" or "contact support", exactly the payment-failure scenario in the Round 3 playbook.
- **Kubernetes:** liveness to `/actuator/health/liveness`, readiness to `/actuator/health/readiness`, plus `preStop` and graceful shutdown (`server.shutdown=graceful`).
- **Observability:** scrape `/actuator/prometheus`, alert on error rate, p99 latency, pool usage and GC.

## Interview questions

````qa
Q: What is Spring Boot Actuator and what are its important endpoints?
A: A module exposing operational endpoints for monitoring and management. Key ones: `health` (with liveness and readiness groups for Kubernetes), `metrics` and `prometheus` (Micrometer metrics), `info`, `loggers` (change log levels at runtime), and diagnostic ones like `env`, `beans`, `mappings`, `conditions`, `threaddump` and `heapdump`. Only `health` is exposed over HTTP by default and the sensitive ones must be secured.

Q: What is the difference between liveness and readiness probes?
A: Liveness tells the orchestrator whether the process is broken and should be restarted, so it should avoid checking external dependencies. Readiness says whether the app can currently serve traffic; when it is false the pod is removed from load balancing but not restarted, and it may include dependency checks.

Q: How do you secure Actuator endpoints?
A: Expose only the endpoints you need (`management.endpoints.web.exposure.include`), put them on a separate management port or network, require authentication through Spring Security, hide health details unless authorised, and never expose `env`, `heapdump`, `threaddump` publicly.

Q: How do you handle exceptions globally in Spring Boot?
A: With a `@RestControllerAdvice` class containing `@ExceptionHandler` methods that map exceptions to consistent responses, ideally `ProblemDetail` bodies. Extend `ResponseEntityExceptionHandler` for standard MVC exceptions, handle domain exceptions with specific status codes and add a catch-all that logs the error and returns a generic message with a correlation id.

Q: @ControllerAdvice vs @RestControllerAdvice?
A: `@RestControllerAdvice` is `@ControllerAdvice` plus `@ResponseBody`, so handler return values are serialised to the response body, which suits REST APIs.

Q: How do you validate request bodies and return useful errors?
A: Annotate DTO fields with Bean Validation constraints (`@NotBlank`, `@Email`, `@Size`) and use `@Valid` on the controller parameter. Validation failures raise `MethodArgumentNotValidException`, which the advice converts into a 400 response listing field errors.

Q: Which HTTP status for a business rule violation like "payment declined"?
A: Commonly 422 Unprocessable Entity (or 409 Conflict for state conflicts, 402 is rarely used). The body should carry a stable machine-readable error code and a user-safe message, and whether the client may retry.

Q: How would you change a log level in production without restarting?
A: Expose the `loggers` endpoint and POST the new `configuredLevel` for a package or logger, then revert after debugging. Secure the endpoint.

Q: How do you add a custom health check or metric?
A: Implement `HealthIndicator` for health; inject `MeterRegistry` and use counters, timers or gauges for metrics.
````

## Knowledge check

````quiz
Q: A database outage makes all your pods restart repeatedly. A likely cause is:
+ The liveness probe depends on the database health
- The readiness probe is missing
- The heap is too large
- Actuator is exposed
E: Liveness should reflect only the process, otherwise a dependency failure causes restart loops.

Q: Which annotation turns controller-advice handler return values into JSON bodies?
- `@ControllerAdvice` alone
+ `@RestControllerAdvice`
- `@ResponseStatus` alone
- `@Component`
E: It includes `@ResponseBody`.

Q: Which Actuator endpoint is exposed over HTTP by default in Spring Boot 3?
- `env`
- `metrics`
+ `health`
- `beans`
E: Only `health` is exposed by default; others need to be included explicitly.
````

## Quick revision

- Actuator: `health` (liveness/readiness), `metrics`/`prometheus`, `loggers`, `info`, diagnostics. Secure the sensitive ones.
- Liveness = restart? (cheap, no dependencies). Readiness = send traffic? (can check dependencies).
- `@RestControllerAdvice` + `@ExceptionHandler` + `ProblemDetail`; log once; correlation id; no stack traces to clients.
- **Trap:** a liveness probe that checks the DB turns a DB outage into an outage of every pod.
