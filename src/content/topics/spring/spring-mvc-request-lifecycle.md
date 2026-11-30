---
id: spring-mvc-request-lifecycle
title: Spring MVC request lifecycle: from the servlet to your JSON response
subject: spring
group: boot
order: 3
level: Core
frequency: high
tags: dispatcherservlet, handler mapping, handler adapter, httpmessageconverter, interceptor, filter, tomcat, request lifecycle, controller, argument resolver, content negotiation, rest controller
summary: What happens between an HTTP request arriving at Tomcat and JSON leaving your controller: filters, DispatcherServlet, handler mapping, argument resolution, message converters, interceptors and exception handling.
---

## What it is and why it exists

Every "explain what happens when a request hits your Spring Boot app" question tests whether you understand the **front controller** design. Spring MVC routes every request through one servlet, the **`DispatcherServlet`**, which delegates to pluggable components. Knowing the order explains where filters, interceptors, validation and error handling live.

## Internal working

```mermaid
sequenceDiagram
  participant C as Client
  participant T as Embedded Tomcat (worker thread)
  participant F as Servlet filters (security, logging, CORS)
  participant D as DispatcherServlet
  participant H as HandlerMapping
  participant I as HandlerInterceptors
  participant A as HandlerAdapter
  participant K as Controller method
  participant M as HttpMessageConverter
  C->>T: HTTP request
  T->>F: filter chain (before the servlet)
  F->>D: doDispatch()
  D->>H: which handler matches URL, method, headers?
  H-->>D: handler + interceptor chain
  D->>I: preHandle()
  D->>A: invoke the handler
  A->>M: read request body to a Java object (JSON to DTO)
  A->>A: resolve @PathVariable, @RequestParam, @Valid
  A->>K: call controller method
  K-->>A: return value
  A->>M: write return value (DTO to JSON)
  D->>I: postHandle(), afterCompletion()
  F-->>C: response
```

Step by step:

1. **Tomcat** accepts the connection and assigns a **worker thread** (the default maximum is 200, set with `server.tomcat.threads.max`). That one thread handles the request from start to finish (unless you use async or virtual threads).
2. **Servlet filters** run first (Spring Security, CORS, request logging, encoding). A filter wraps the whole request and can stop it.
3. **`DispatcherServlet`** is the single entry point (the *front controller*).
4. **`HandlerMapping`** (`RequestMappingHandlerMapping`) finds the controller method matching the path, HTTP method and `consumes`/`produces`/headers. If nothing matches: 404; if the path matches but the method does not: 405.
5. **`HandlerInterceptor.preHandle`** callbacks run (Spring MVC level, aware of the handler; good for auth-ish checks, timing, locale).
6. **`HandlerAdapter`** (`RequestMappingHandlerAdapter`) prepares the call: **argument resolvers** bind `@PathVariable`, `@RequestParam`, `@RequestHeader`, and `@RequestBody` (via an **`HttpMessageConverter`**, usually Jackson for JSON), then **validation** runs for `@Valid`.
7. Your **controller method** executes and calls services.
8. **Return value handlers** process the result: with `@RestController`/`@ResponseBody`, an `HttpMessageConverter` serialises the object to the response body, choosing the format by **content negotiation** (`Accept` header) and sets the status.
9. `postHandle` and `afterCompletion` run; the response goes back through the filters.
10. **If anything throws**, **`HandlerExceptionResolver`s** step in: `@ExceptionHandler` methods and `@ControllerAdvice` (see the error handling topic), `ResponseStatusException`, and finally the default error handling (`/error`).

## Filter vs interceptor vs AOP

| | Servlet **Filter** | **HandlerInterceptor** | **AOP aspect** |
| --- | --- | --- | --- |
| Level | Servlet container, before Spring MVC | Spring MVC, around the handler | Method calls on Spring beans |
| Knows the controller method? | No | Yes | Yes (any bean) |
| Typical use | Security, CORS, compression, request logging | Auth checks, timing, locale | Transactions, caching, auditing |
| Sees the request body? | Raw stream (careful: it can be read only once) | Not the parsed body | The method arguments |

## Other things worth knowing

- **`@Controller` vs `@RestController`:** `@RestController` = `@Controller` + `@ResponseBody` on every method (return values are written to the body, not resolved as view names).
- **Controllers are singletons**, so keep them stateless; each request runs on its own thread.
- **Async:** returning `Callable`, `DeferredResult` or `CompletableFuture` frees the Tomcat thread while work continues elsewhere; WebFlux is the fully reactive alternative; on Java 21, virtual threads let simple blocking code scale.
- **Validation errors** from `@Valid @RequestBody` throw `MethodArgumentNotValidException` (400); wrong types give `MethodArgumentTypeMismatchException`; unparsable JSON gives `HttpMessageNotReadableException`.
- **Why one slow endpoint can take down the app:** worker threads are a finite pool; when all 200 are busy waiting on a slow dependency, new requests queue or are refused (see resilience).

## Interview questions

````qa
Q: Explain the request lifecycle in a Spring Boot application.
A: The embedded server assigns a worker thread, servlet filters run, then the DispatcherServlet finds the matching handler through HandlerMapping, runs interceptors' preHandle, uses a HandlerAdapter to resolve arguments (reading and validating the JSON body through HttpMessageConverters), invokes the controller, writes the return value back through a message converter, runs postHandle and afterCompletion, and the response returns through the filters. Exceptions are routed to exception resolvers and @ControllerAdvice.

Q: What is the DispatcherServlet?
A: The front controller of Spring MVC: the single servlet that receives all requests and delegates to HandlerMappings, HandlerAdapters, view or message converters and exception resolvers.

Q: Filter vs HandlerInterceptor?
A: A filter belongs to the servlet container and wraps the whole request before it reaches Spring MVC (security, CORS, logging), without knowledge of the handler. An interceptor is part of Spring MVC, runs around the matched handler and has access to it, but not to the raw stream or earlier filters' concerns.

Q: How does Spring convert JSON to a Java object and back?
A: HttpMessageConverters, typically Jackson's MappingJackson2HttpMessageConverter. The adapter reads the request body with a converter chosen by Content-Type for `@RequestBody`, and writes return values with one chosen by the Accept header for `@ResponseBody` or `@RestController`.

Q: @Controller vs @RestController?
A: `@RestController` combines `@Controller` and `@ResponseBody`, so every method's return value is serialised into the response body rather than interpreted as a view name.

Q: What happens when no handler matches a request?
A: DispatcherServlet returns 404 (or 405 if the path exists for another HTTP method), which you can customise through the error handling configuration.

Q: How many requests can a Spring Boot app handle at the same time?
A: With embedded Tomcat each in-flight request occupies a worker thread, 200 by default, plus an accept queue. Blocking calls hold those threads, so capacity depends on how long requests take, which is why timeouts, async handling or virtual threads and connection pool sizing matter.

Q: How does Spring handle exceptions thrown from a controller?
A: HandlerExceptionResolvers handle them: `@ExceptionHandler` methods in the controller or a `@ControllerAdvice`, `ResponseStatusException` and default resolvers, and finally the container error page mapped to `/error`.
````

## Knowledge check

````quiz
Q: Which component first receives an HTTP request in Spring MVC after the servlet filters?
- HandlerAdapter
+ DispatcherServlet
- Controller
- HttpMessageConverter
E: It is the front controller that delegates to everything else.

Q: Where would you put request-ID logging that must run before Spring Security?
- A `@Service`
- An aspect
+ A servlet filter registered before the security chain
- `@PostConstruct`
E: Filters run before the DispatcherServlet and can be ordered.

Q: What turns a returned DTO into JSON in a `@RestController`?
- The DispatcherServlet itself
+ An HttpMessageConverter (typically Jackson)
- The HandlerMapping
- The servlet container
E: Return values are written through message converters.
````

## Quick revision

- Tomcat thread, filters, `DispatcherServlet`, HandlerMapping, interceptors, HandlerAdapter (argument resolvers, validation, converters), controller, converters write the response, exception resolvers.
- Filter (container level) vs Interceptor (MVC level) vs AOP (bean methods).
- `@RestController` = `@Controller` + `@ResponseBody`. Controllers are singletons.
- **Trap:** reading the request body in a filter consumes it unless you wrap the request.
