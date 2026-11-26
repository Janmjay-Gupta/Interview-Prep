---
id: executors-completablefuture
title: ExecutorService, thread pools and CompletableFuture
subject: java
group: concurrency
order: 3
level: Advanced
frequency: high
tags: executorservice, threadpoolexecutor, thread pool, completablefuture, rejection policy, blocking queue, future, async, common pool
summary: How ThreadPoolExecutor decides between core threads, queue and extra threads, why Executors factory methods are risky, and how to compose asynchronous work with CompletableFuture without starving the common pool.
---

## What it is and why it exists

Creating a thread per task is expensive (a platform thread reserves stack memory and OS resources) and unbounded: a traffic spike can create thousands of threads and take the process down. A **thread pool** reuses a fixed set of worker threads fed by a queue, which bounds resource use and gives you a place to apply back-pressure.

## Internal working: ThreadPoolExecutor

Constructor: `ThreadPoolExecutor(corePoolSize, maximumPoolSize, keepAliveTime, unit, workQueue, threadFactory, rejectedHandler)`.

```mermaid
flowchart TD
  S["execute(task)"] --> A{"running threads < corePoolSize?"}
  A -- "yes" --> N1["start a new core thread for the task"]
  A -- "no" --> B{"queue.offer(task) succeeds?"}
  B -- "yes" --> Q["task waits in the queue"]
  B -- "no" --> C{"running threads < maximumPoolSize?"}
  C -- "yes" --> N2["start a non-core thread"]
  C -- "no" --> R["rejection handler runs"]
```

The order surprises people: the pool prefers **queueing over growing past core size**. With an **unbounded queue** the pool never grows beyond the core size, so `maximumPoolSize` is ignored.

**Rejection policies:** `AbortPolicy` (default, throws `RejectedExecutionException`), `CallerRunsPolicy` (the submitting thread runs the task, which naturally slows producers: simple back-pressure), `DiscardPolicy`, `DiscardOldestPolicy`.

```java title="PoolRejectionDemo.java" run
import java.util.concurrent.*;

public class PoolRejectionDemo {
    public static void main(String[] args) throws Exception {
        ThreadPoolExecutor pool = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(1));
        CountDownLatch release = new CountDownLatch(1);
        Runnable block = () -> { try { release.await(); } catch (InterruptedException ignored) { } };

        pool.execute(block);              // runs on the single core thread
        pool.execute(block);              // waits in the queue (capacity 1)
        try {
            pool.execute(block);          // queue full and max threads reached
        } catch (RejectedExecutionException e) {
            System.out.println("third task rejected: queue full and max threads reached");
        }
        release.countDown();
        pool.shutdown();
        System.out.println("terminated cleanly: " + pool.awaitTermination(5, TimeUnit.SECONDS));
    }
}
```

```output
third task rejected: queue full and max threads reached
terminated cleanly: true
```

### Why the `Executors` factory methods are risky

- `newFixedThreadPool(n)` and `newSingleThreadExecutor()` use an **unbounded `LinkedBlockingQueue`**: under load the queue grows until you hit `OutOfMemoryError`.
- `newCachedThreadPool()` has **no upper bound on threads** (`SynchronousQueue`, max = `Integer.MAX_VALUE`): a burst can create thousands of threads.
- Prefer an explicit `ThreadPoolExecutor` with a **bounded queue**, a named `ThreadFactory` (for thread dumps) and a deliberate rejection policy.

### Sizing

- **CPU-bound** work: about `cores` (or `cores + 1`).
- **I/O-bound** work: `cores * (1 + wait time / compute time)`, tuned by measurement. Never guess for production; look at queue depth, latency percentiles and CPU.
- Separate pools per dependency (a *bulkhead*), so a slow downstream cannot consume every thread.

### Shutdown

`shutdown()` stops accepting tasks and lets queued ones finish. `shutdownNow()` interrupts running tasks and drains the queue. Always `awaitTermination` and handle interruption. Un-shut-down pools keep non-daemon threads alive and prevent JVM exit.

## Future and CompletableFuture

`Future.get()` blocks and cannot be composed. **`CompletableFuture`** is a promise you can chain without blocking:

| Method | Meaning |
| --- | --- |
| `supplyAsync(supplier, executor)` | run async, produce a value |
| `thenApply(fn)` | transform the result (like `map`) |
| `thenCompose(fn)` | chain another future (like `flatMap`); avoids `CF<CF<T>>` |
| `thenCombine(other, fn)` | combine two independent futures |
| `allOf(...)` / `anyOf(...)` | wait for all / the first |
| `exceptionally(fn)` / `handle(fn)` | recover; `handle` sees result **and** exception |
| `orTimeout`, `completeOnTimeout` (Java 9) | time limits |
| `join()` vs `get()` | `join` throws unchecked `CompletionException`; `get` throws checked exceptions |

```java title="CompletableFutureDemo.java" run
import java.util.concurrent.*;

public class CompletableFutureDemo {
    public static void main(String[] args) {
        ExecutorService pool = Executors.newFixedThreadPool(2);

        CompletableFuture<Integer> price = CompletableFuture.supplyAsync(() -> 100, pool);
        CompletableFuture<Integer> tax = CompletableFuture.supplyAsync(() -> 18, pool);
        System.out.println(price.thenCombine(tax, Integer::sum).thenApply(t -> "total=" + t).join());

        System.out.println(CompletableFuture.supplyAsync(() -> "user-7", pool)
            .thenCompose(id -> CompletableFuture.supplyAsync(() -> id + ":orders=3", pool)).join());

        String recovered = CompletableFuture.<String>supplyAsync(() -> { throw new IllegalStateException("boom"); }, pool)
            .exceptionally(ex -> "fallback after " + ex.getClass().getSimpleName() + "/" + ex.getCause().getMessage())
            .join();
        System.out.println(recovered);

        pool.shutdown();
    }
}
```

```output
total=118
user-7:orders=3
fallback after CompletionException/boom
```

> [!WARNING]
> `supplyAsync(supplier)` without an executor uses the **common ForkJoinPool**, which has only about `cores - 1` threads and daemon threads. Put blocking I/O there and you starve parallel streams and every other default async task in the JVM. Always pass your own executor for blocking work.

Other gotchas: exceptions inside async stages are **wrapped in `CompletionException`**; an unobserved failed future is silently swallowed; `thenApply` runs on whichever thread completed the previous stage (use `thenApplyAsync` to move it); `get()` blocks and defeats the purpose if overused.

## Real-world usage

- **Aggregating microservice calls:** fire independent calls with `supplyAsync` on a dedicated pool, join with `allOf`/`thenCombine`, add `orTimeout` and `exceptionally` fallbacks.
- **Back-pressure:** bounded queue plus `CallerRunsPolicy` slows producers rather than losing work.
- **Spring `@Async`:** configure a `ThreadPoolTaskExecutor` bean, otherwise Spring Boot's default executor may be used and tuning is missed.
- **Java 21+:** virtual threads simplify blocking I/O fan-out (see the virtual threads topic).

## Interview questions

````qa
Q: Explain how ThreadPoolExecutor processes a submitted task.
A: If fewer than `corePoolSize` threads are running it starts a new thread. Otherwise it tries to put the task in the work queue. If the queue is full and fewer than `maximumPoolSize` threads exist, it starts an extra thread; if that is also exhausted the rejection handler runs. Note that queueing is preferred over growing past the core size.

Q: Why is `Executors.newFixedThreadPool` considered dangerous in production?
A: It uses an unbounded `LinkedBlockingQueue`, so a slow consumer lets tasks pile up until memory runs out. Use a `ThreadPoolExecutor` with a bounded queue and an explicit rejection policy, or `CallerRunsPolicy` for back-pressure.

Q: What are the rejection policies?
A: Abort (throw), CallerRuns (submitter runs the task), Discard (drop silently), DiscardOldest (drop the head of the queue and retry). You can also implement `RejectedExecutionHandler`.

Q: How do you size a thread pool?
A: CPU-bound: roughly the number of cores. I/O-bound: `cores * (1 + wait/compute)` as a starting point, then measure under realistic load. Use separate bounded pools per downstream dependency so one slow service cannot take all threads.

Q: Future vs CompletableFuture?
A: `Future` only offers blocking `get()` and cancellation. `CompletableFuture` supports non-blocking composition (`thenApply`, `thenCompose`, `thenCombine`), combining many futures, exception handling and timeouts, and can be completed manually.

Q: thenApply vs thenCompose?
A: `thenApply` maps the value with a function returning a plain value. `thenCompose` is for a function that returns another `CompletableFuture`; it flattens it, like `map` vs `flatMap`.

Q: What does CompletableFuture.supplyAsync use if you do not pass an executor, and why is it a problem?
A: The common ForkJoinPool, which is small and shared with parallel streams. Blocking tasks there starve other work, so supply a dedicated executor for blocking or I/O tasks.

Q: How do you handle exceptions in a CompletableFuture chain?
A: `exceptionally` for a fallback value, `handle` or `whenComplete` to inspect both result and exception. Exceptions are wrapped in `CompletionException`, so unwrap with `getCause()`. Add `orTimeout` to bound waiting.

Q: What is the difference between shutdown() and shutdownNow()?
A: `shutdown` stops accepting new tasks but lets running and queued tasks complete. `shutdownNow` attempts to stop running tasks by interrupting them and returns the list of queued tasks that never started.

Q: Blocking vs non-blocking calls?
A: A blocking call holds its thread until the result is available, so throughput is limited by thread count. A non-blocking/asynchronous call returns immediately and delivers the result through a callback or future, letting a few threads serve many in-flight operations.
````

## Knowledge check

````quiz
Q: A pool has core=2, max=10, and an unbounded `LinkedBlockingQueue`. Under heavy load, how many threads run?
- Up to 10
+ 2, because tasks queue instead of creating extra threads
- 12
- Unlimited
E: Extra threads are only created when the queue refuses a task. An unbounded queue never refuses.

Q: Which call combines two independent futures?
- `thenCompose`
- `thenApply`
+ `thenCombine`
- `exceptionally`
E: `thenCombine` takes the other future and a bi-function.

Q: Where does `CompletableFuture.supplyAsync(() -> blockingCall())` run when no executor is given?
- A new thread each time
- The caller thread
+ The common ForkJoinPool
- A virtual thread
E: That shared pool is small, so blocking calls there are harmful.
````

## Quick revision

- Pool flow: core threads, then queue, then up to max, then reject. Unbounded queue means max is never used.
- Use bounded queues, named threads, explicit rejection policy; one pool per dependency.
- `CompletableFuture`: `thenApply` (map), `thenCompose` (flatMap), `thenCombine`, `allOf`, `exceptionally`/`handle`.
- Never run blocking work on the common pool.
- **Trap:** `Executors.newFixedThreadPool` hides an unbounded queue.
