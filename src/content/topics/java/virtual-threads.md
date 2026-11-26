---
id: virtual-threads
title: Virtual threads (Java 21)
subject: java
group: modern
order: 2
level: Advanced
frequency: high
tags: virtual threads, project loom, platform threads, carrier thread, pinning, structured concurrency, thread per request, semaphore
summary: Why thread-per-request stops scaling, how virtual threads mount on carrier threads and unmount on blocking I/O, where they do not help, and what pinning is.
---

## What it is and why it exists

The simplest server design is **one thread per request** with plain blocking code. It reads well and debugs well, but a **platform thread** is a thin wrapper over an OS thread: it reserves stack memory (about 1 MB of address space by default), costs scheduling work in the kernel, and you can realistically run a few thousand. When each request spends most of its time **waiting** on a database or HTTP call, threads sit idle while holding that expensive resource, so the thread count (not the CPU) caps throughput.

Before virtual threads you escaped this with reactive or callback code, which scales but is harder to write, read and debug. **Virtual threads** (final in **Java 21**, JEP 444) keep the simple blocking style and make threads cheap.

## Internal working

- A virtual thread is a `Thread` object scheduled by the **JVM**, not the OS. Its stack frames live on the **heap** as a *continuation* and grow and shrink as needed, so a virtual thread costs on the order of a few hundred bytes to kilobytes.
- Virtual threads run by being **mounted** on a small pool of **carrier threads** (platform threads in a `ForkJoinPool`, parallelism about the number of cores).
- When the code reaches a blocking operation that the JDK has made virtual-thread-aware (socket and file I/O, `Thread.sleep`, `LockSupport.park`, `java.util.concurrent` locks and queues), the virtual thread **unmounts**: its stack is saved to the heap and the carrier is freed to run another virtual thread. When the I/O completes, it is scheduled again.

```mermaid
sequenceDiagram
  participant V1 as Virtual thread 1
  participant C as Carrier thread
  participant V2 as Virtual thread 2
  participant IO as Network or DB
  V1->>C: mount, run code
  V1->>IO: blocking read
  Note over V1,C: unmount: stack copied to heap, carrier freed
  C->>V2: mount V2, run its code
  IO-->>V1: data ready
  Note over V1: scheduled again on any free carrier
```

## What changes and what does not

| | Platform thread | Virtual thread |
| --- | --- | --- |
| Managed by | OS | JVM |
| Memory per thread | ~1 MB stack reserved | grows on demand, small |
| Practical count | thousands | millions |
| Creation cost | high, so pooled | trivial, **never pool them** |
| Best for | CPU-bound work | **blocking I/O at high concurrency** |

Virtual threads improve **throughput under high concurrency of blocking tasks**. They do **not** make a single request faster, and they do **not** help CPU-bound work (you are still limited by cores).

## Code you can run

```java title="VirtualThreadsDemo.java" run
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicBoolean;

public class VirtualThreadsDemo {
    public static void main(String[] args) {
        AtomicInteger done = new AtomicInteger();
        AtomicBoolean wasVirtual = new AtomicBoolean();

        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {     // one new virtual thread per task
            for (int i = 0; i < 10_000; i++) {
                executor.submit(() -> {
                    try { Thread.sleep(50); } catch (InterruptedException ignored) { }   // blocking call unmounts
                    wasVirtual.set(Thread.currentThread().isVirtual());
                    done.incrementAndGet();
                });
            }
        }                                                                       // close() waits for all tasks

        System.out.println("all done: " + done.get() + ", virtual: " + wasVirtual.get());
    }
}
```

```output
all done: 10000, virtual: true
```

Ten thousand platform threads sleeping at once would be heavy; here they run on a handful of carriers. Other ways to start one: `Thread.startVirtualThread(runnable)` and `Thread.ofVirtual().name("worker-", 0).start(runnable)`. In Spring Boot 3.2+ on Java 21, set `spring.threads.virtual.enabled=true`.

## Failure modes at scale

- **Pinning.** A virtual thread is *pinned* to its carrier (cannot unmount) while blocking inside a **`synchronized` block/method** (before JDK 24) or in a **native/foreign call**. Many pinned threads can exhaust the carriers and stall everything. On Java 21, use `ReentrantLock` instead of `synchronized` around blocking code; JDK 24 (JEP 491) removed most `synchronized` pinning. Detect with `-Djdk.tracePinnedThreads=full` or JFR.
- **Downstream overload.** With millions of cheap threads you can flood a database. The thread count no longer limits concurrency, so limit it explicitly: a **`Semaphore`**, a bounded connection pool (HikariCP) or rate limiter. **Do not use a thread pool to limit virtual threads**; use a semaphore.
- **`ThreadLocal` abuse.** Every virtual thread has its own `ThreadLocal` map, so large thread-local caches multiply memory. Prefer passing data explicitly or scoped values.
- **CPU-bound tasks** gain nothing and can delay I/O tasks sharing the carriers.
- **Pooling them** defeats the design: create one per task.

> [!WARNING]
> Virtual threads do not remove the need for timeouts, bulkheads and circuit breakers. If a downstream hangs, you now accumulate **millions of hung threads** instead of thousands, which just moves the failure to memory.

## Interview questions

````qa
Q: What are virtual threads and why do we need them?
A: Virtual threads are lightweight threads managed by the JVM (final in Java 21). Platform threads are costly OS threads, so a thread-per-request server is limited by thread count when requests mostly wait on I/O. Virtual threads let you keep simple blocking code while supporting huge numbers of concurrent tasks, because a blocked virtual thread unmounts from its carrier and frees it for other work.

Q: How are platform threads different from virtual threads?
A: Platform threads map one-to-one to OS threads, have fixed large stacks and are expensive, so they are pooled. Virtual threads are scheduled by the JVM onto a few carrier threads, have small heap-allocated stacks, are cheap enough to create per task and are not meant to be pooled.

Q: How does a virtual thread work internally?
A: Its stack is stored as a continuation on the heap. The scheduler (a ForkJoinPool) mounts it on a carrier thread to run. When it blocks on I/O or a lock, it yields: the stack is saved to the heap and the carrier moves on. When ready, it is mounted again, possibly on a different carrier.

Q: Do virtual threads make CPU-bound code faster?
A: No. They improve throughput for blocking, I/O-bound workloads. CPU-bound work is limited by the number of cores, so use a bounded pool (such as ForkJoinPool or a fixed pool) for it.

Q: What is thread pinning?
A: When a virtual thread cannot unmount while blocked, so it holds its carrier thread. In Java 21 this happens when blocking inside `synchronized` or in native code. Too many pinned threads can exhaust the carriers. Use `ReentrantLock` for blocking sections, or upgrade to a JDK where `synchronized` no longer pins (JDK 24+).

Q: How do you limit concurrency with virtual threads?
A: Not with a thread pool. Use a `Semaphore` around the scarce resource, a bounded connection pool or a rate limiter, because creating more virtual threads is almost free and will otherwise overwhelm databases and downstream services.

Q: How do you enable virtual threads in Spring Boot?
A: On Java 21 with Boot 3.2 or later, set `spring.threads.virtual.enabled=true` so Tomcat and the async executors use virtual threads. Still tune connection pools, since Hikari's pool size now becomes the real concurrency limit for DB work.

Q: Are virtual threads a replacement for reactive programming?
A: For many I/O-bound services they give most of the scalability with simpler imperative code and normal stack traces. Reactive streams still help with back-pressure and event streaming pipelines, so they are complementary rather than strictly replaced.
````

## Knowledge check

````quiz
Q: Which workload benefits most from virtual threads?
- CPU-intensive image processing
+ Many concurrent requests that mostly wait on database or HTTP calls
- A single long computation
- Tight numerical loops
E: Virtual threads shine when tasks block, because blocking is cheap and frees carrier threads.

Q: What is the right way to cap concurrent database calls when using virtual threads?
- A fixed thread pool of virtual threads
+ A Semaphore or a bounded connection pool
- Reduce the carrier thread count to 1
- Nothing is needed
E: Virtual threads are abundant, so concurrency must be limited explicitly.

Q: On Java 21, which can pin a virtual thread to its carrier?
- Calling `Thread.sleep`
- Using `ReentrantLock`
+ Blocking while inside a `synchronized` block
- Reading from a socket
E: `synchronized` monitors pin on Java 21 (improved in later JDKs).
````

## Quick revision

- Virtual thread = JVM-scheduled, cheap, heap stack, mounted on carrier threads; unmounts on blocking I/O.
- Great for blocking I/O at scale; no gain for CPU-bound; do not pool; limit with semaphores.
- Pinning: `synchronized` (Java 21) and native calls; prefer `ReentrantLock`.
- Spring Boot 3.2+: `spring.threads.virtual.enabled=true`.
- **Trap:** virtual threads do not reduce per-request latency or remove the need for timeouts and bulkheads.
