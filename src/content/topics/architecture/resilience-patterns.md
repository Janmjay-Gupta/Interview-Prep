---
id: resilience-patterns
title: Resilience: timeouts, retries, circuit breaker, bulkhead and rate limiting
subject: architecture
group: resilience
order: 1
level: Advanced
frequency: high
tags: resilience4j, circuit breaker, retry, backoff, jitter, timeout, bulkhead, rate limiting, token bucket, cascading failure, vip, backpressure
summary: How one slow dependency takes down a whole system, and the patterns that stop it. Includes working token-bucket and circuit-breaker simulations, and how to give VIP users faster service.
---

## What it is and why it exists

In a call chain A to B to C, if C slows down, B's threads pile up waiting, then A's threads pile up waiting for B, and the whole system stalls even though only C is sick. This is a **cascading failure**. Resilience patterns are about **containing** failure and **failing fast**.

```mermaid
flowchart LR
  U["Users"] --> A["Service A<br/>thread pool fills"]
  A --> B["Service B<br/>thread pool fills"]
  B --> C["Service C<br/>slow or down"]
  C -. "slow responses hold threads" .-> B
  B -. "backs up" .-> A
```

## The toolbox

1. **Timeouts (always).** Every remote call has a connect and read timeout. No timeout means a hung dependency holds a thread forever. Make downstream timeouts **shorter** than the caller's overall budget.
2. **Retries.** Only for **transient** failures (timeout, 503, connection reset), never for 4xx or business errors, and only if the operation is **idempotent**. Use **exponential backoff with jitter** (random spread) so many clients do not retry in lockstep. Retry at **one layer only**: three layers retrying three times each turns one failure into 27 calls, a *retry storm*.
3. **Circuit breaker.** Stops calling a failing dependency: CLOSED (normal) → OPEN after the failure rate passes a threshold (calls fail immediately, giving the dependency room to recover) → HALF_OPEN after a wait (a few trial calls) → CLOSED if they succeed, else OPEN again.
4. **Bulkhead.** Isolate resources per dependency (separate thread pools or semaphores) so one slow dependency cannot consume everything, like watertight compartments in a ship.
5. **Fallback / graceful degradation.** Cached data, default values, "recommendations unavailable", queue the request for later.
6. **Rate limiting / load shedding.** Protect yourself from overload by rejecting excess requests early (429) instead of collapsing.
7. **Backpressure and queues.** Buffer spikes with bounded queues and tell producers to slow down.

In Spring: **Resilience4j** (`@CircuitBreaker`, `@Retry`, `@Bulkhead`, `@RateLimiter`, `@TimeLimiter`), configured in YAML. Remember these are proxy-based annotations, so self-invocation bypasses them.

```java
@CircuitBreaker(name = "inventory", fallbackMethod = "inventoryFallback")
@Retry(name = "inventory")                       // order of aspects matters: retry wraps the breaker by default config
public StockInfo getStock(String sku) { return inventoryClient.stock(sku); }

StockInfo inventoryFallback(String sku, Throwable t) { return StockInfo.unknown(sku); }
```

## Circuit breaker you can run

```java title="CircuitBreakerDemo.java" run
public class CircuitBreakerDemo {
    enum State { CLOSED, OPEN, HALF_OPEN }

    static class Breaker {
        State state = State.CLOSED;
        int failures;
        long openedAt;
        final int threshold = 3;
        final long waitMs = 1000;

        String call(boolean downstreamOk, long nowMs) {
            if (state == State.OPEN) {
                if (nowMs - openedAt >= waitMs) state = State.HALF_OPEN;      // allow a trial call
                else return "REJECTED (open)";                                 // fail fast, no downstream call
            }
            if (downstreamOk) { state = State.CLOSED; failures = 0; return "ok -> " + state; }
            failures++;
            if (state == State.HALF_OPEN || failures >= threshold) { state = State.OPEN; openedAt = nowMs; }
            return "fail -> " + state;
        }
    }

    public static void main(String[] args) {
        Breaker b = new Breaker();
        System.out.println(b.call(false, 0));
        System.out.println(b.call(false, 10));
        System.out.println(b.call(false, 20));      // third failure opens the breaker
        System.out.println(b.call(true, 500));      // still open: rejected without calling downstream
        System.out.println(b.call(true, 1100));     // wait elapsed: half-open trial succeeds
    }
}
```

```output
fail -> CLOSED
fail -> CLOSED
fail -> OPEN
REJECTED (open)
ok -> CLOSED
```

## Rate limiting: preventing too many requests

Common algorithms:

| Algorithm | Idea | Note |
| --- | --- | --- |
| **Token bucket** | A bucket refills at a steady rate up to a capacity; each request takes a token | Allows **bursts** up to capacity; most popular |
| Leaky bucket | Requests drain at a fixed rate | Smooths output |
| Fixed window counter | Count per time window | Simple, but allows 2x bursts at window edges |
| Sliding window | Count over a rolling window | More accurate, more memory |

```java title="TokenBucketDemo.java" run
public class TokenBucketDemo {
    static class TokenBucket {
        final long capacity; final double refillPerSec; double tokens; long lastMs;
        TokenBucket(long capacity, double refillPerSec, long nowMs) {
            this.capacity = capacity; this.refillPerSec = refillPerSec; this.tokens = capacity; this.lastMs = nowMs;
        }
        boolean tryAcquire(long nowMs) {
            tokens = Math.min(capacity, tokens + (nowMs - lastMs) / 1000.0 * refillPerSec);
            lastMs = nowMs;
            if (tokens >= 1) { tokens -= 1; return true; }
            return false;
        }
    }

    public static void main(String[] args) {
        TokenBucket b = new TokenBucket(3, 1.0, 0);          // burst of 3, refill 1 token per second
        StringBuilder t0 = new StringBuilder("t=0: ");
        for (int i = 0; i < 4; i++) t0.append(b.tryAcquire(0)).append(' ');
        System.out.println(t0.toString().trim());
        System.out.println("t=1000: " + b.tryAcquire(1000));
        System.out.println("t=1100: " + b.tryAcquire(1100));
    }
}
```

```output
t=0: true true true false
t=1000: true
t=1100: false
```

**At scale:** an in-memory limiter is per instance, so with 10 pods the effective limit is 10x. Use a **shared store** (Redis with an atomic Lua script, as Spring Cloud Gateway's `RequestRateLimiter` does) or limit at the gateway. Limit per **API key or user**, not just per IP, return **429 with `Retry-After`**, and keep the limiter itself fast and fail-open or fail-closed by deliberate choice.

## Faster responses for VIP consumers

Same ideas, applied to capacity: identify the tier from a token claim or API key at the gateway, then give VIPs

- **higher rate limits** and a **separate token bucket**,
- **dedicated capacity** (separate instances or a separate bulkhead/thread pool, or a separate gateway route),
- **priority queues** (a `PriorityBlockingQueue`, separate Kafka topic or consumer group with more consumers),
- shorter timeouts and no shedding until the general tier is shed.

Trade-off: reserved capacity sits idle when VIPs are quiet, and you must stop the general tier from being completely starved (guarantee a minimum share).

## Interview questions

````qa
Q: How will you prevent a lot of requests from overwhelming your service?
A: Defend in layers: rate limit at the gateway per client (token bucket, shared state in Redis, 429 with Retry-After), autoscale stateless instances, cache hot reads, use bounded queues and backpressure for work that can wait, apply timeouts, bulkheads and circuit breakers to protect dependencies, and shed low-priority load under pressure. Also use a CDN/WAF for abusive traffic.

Q: How would you give VIP consumers faster responses than general consumers?
A: Identify the tier at the gateway, apply separate and higher rate limits, route VIP traffic to dedicated capacity or a separate bulkhead and use priority queues or dedicated consumers for async work. Guarantee a minimum share for the general tier so it is not starved, and accept that reserved capacity costs idle resources.

Q: What happens if one microservice fails? Does it impact the others and why?
A: With synchronous chains yes: callers wait on the failing service, their threads and connections are exhausted and the failure cascades upstream. Containment needs timeouts, circuit breakers, bulkheads, fallbacks and async messaging so the rest degrade gracefully instead of failing together.

Q: Explain the circuit breaker pattern.
A: A proxy that monitors calls to a dependency. When failures exceed a threshold it opens and rejects calls immediately, protecting both sides. After a wait it goes half-open and lets a few trial calls through; success closes it, failure re-opens it. Combine with a fallback.

Q: What are the rules for retries?
A: Retry only transient failures and only idempotent operations, cap attempts, use exponential backoff with jitter, retry at one layer, respect a total time budget and combine with a circuit breaker. Otherwise retries amplify the outage.

Q: Token bucket vs fixed window rate limiting?
A: Token bucket refills steadily and permits bounded bursts, smoothing traffic. A fixed window counter resets each interval and can allow twice the limit around the boundary. Token bucket is usually preferred.

Q: Why is an in-memory rate limiter not enough in production?
A: Each instance has its own counters, so the global limit multiplies with the instance count and resets on restart. Use a shared store such as Redis with atomic operations, or enforce the limit at a single gateway.

Q: What is a bulkhead?
A: Isolating resources per dependency or tenant (separate thread pools or semaphore limits) so that one slow or failing dependency can exhaust only its own allocation, not the whole service.

Q: What is a retry storm?
A: When multiple layers or many clients retry failed calls simultaneously, multiplying load on an already struggling service and preventing its recovery. Prevent with single-layer retries, jittered backoff, retry budgets and circuit breakers.
````

## Knowledge check

````quiz
Q: A circuit breaker has just opened. What happens to the next call?
- It is sent to the downstream service
+ It fails immediately without calling the downstream
- It is queued indefinitely
- The breaker closes
E: Failing fast protects the struggling dependency and the caller's threads.

Q: Which retry policy is safest?
- Immediate retries forever
- Retry every layer 3 times
+ Exponential backoff with jitter, capped attempts, idempotent operations only
- Retry POSTs without idempotency keys
E: Backoff with jitter spreads load and idempotency prevents duplicate effects.

Q: Why does a per-instance in-memory limiter fail to enforce a global limit of 100 req/s across 5 pods?
+ Each pod allows up to 100, giving about 500 overall
- It blocks all traffic
- It cannot count
- It only works with HTTPS
E: State must be shared or enforced at a central point.
````

## Quick revision

- Cascading failure is the enemy: timeouts, retries with backoff and jitter (one layer), circuit breaker, bulkhead, fallback, rate limiting.
- Breaker: CLOSED, OPEN (fail fast), HALF_OPEN (trial).
- Token bucket allows bursts; shared state (Redis) for multi-instance; return 429 + Retry-After.
- VIP: separate limits, capacity, queues, with a floor for the general tier.
- **Trap:** retrying non-idempotent calls or retrying at every layer.
