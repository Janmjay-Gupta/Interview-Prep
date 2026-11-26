---
id: oom-troubleshooting
title: Diagnosing and fixing OutOfMemoryError
subject: java
group: jvm
order: 2
level: Advanced
frequency: high
tags: outofmemoryerror, heap dump, memory leak, mat, jcmd, jmap, threadlocal, oomkilled, kubernetes, gc overhead
summary: A repeatable workflow for OOM incidents: read the exact error type, capture a heap dump, find the leak with a dominator tree, and tell Java OOM apart from a container OOM-kill.
---

## What it is and why it exists

"OutOfMemoryError" is a family of errors, not one. The **message after the colon** tells you which memory area ran out, and each has different causes and fixes. The wrong reflex is "raise `-Xmx`": that delays a leak, it does not fix it.

## The error types

| Message | Meaning | Typical causes |
| --- | --- | --- |
| `Java heap space` | Heap is full of **live** objects | Leak (unbounded cache/collection), loading too much data (`findAll()`), too-small `-Xmx` |
| `GC overhead limit exceeded` | JVM spends almost all time in GC and reclaims almost nothing | Same as above; heap is nearly full of live data |
| `Metaspace` | Class metadata exhausted | Class loader leak (hot redeploy), runaway proxy/bytecode generation |
| `unable to create new native thread` | OS refused a thread | Too many threads, thread leak, low ulimit or container limits |
| `Direct buffer memory` | Off-heap NIO buffers exhausted | Netty/NIO buffers not released |
| `Requested array size exceeds VM limit` | One huge array allocation | Bad size calculation, huge payloads |

## Internal working: how a "leak" exists in Java

A leak is not lost memory. It is **memory that is still reachable but never used again**. Because the GC only frees unreachable objects, one forgotten reference (a static map, a listener list, a `ThreadLocal` in a pooled thread) keeps the whole object graph alive, and the **old generation grows after every full GC**.

```mermaid
flowchart TD
  A["Alert: latency up, OOM, or pod restarts"] --> B{"What is the exact error?"}
  B -- "Java heap space / GC overhead" --> C["Capture heap dump<br/>HeapDumpOnOutOfMemoryError or jcmd GC.heap_dump"]
  B -- "Metaspace" --> D["Check class loader count and dynamic class generation"]
  B -- "native thread" --> E["Thread dump: count and names of threads, check pools"]
  B -- "No Java error, pod OOMKilled / exit 137" --> F["Container limit: heap + off-heap exceeded the cgroup limit"]
  C --> G["Open in Eclipse MAT: leak suspects, dominator tree"]
  G --> H["Find the GC-root path that retains the objects"]
  H --> I["Fix the retention: bound the cache, remove listener, clear ThreadLocal, close resources"]
  I --> J["Verify: heap after full GC is flat over time"]
```

## Workflow, step by step

1. **Capture evidence automatically.** Start the JVM with `-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps` (and `-XX:+ExitOnOutOfMemoryError` so the orchestrator restarts the instance rather than keeping a half-dead process).
2. **Or capture on demand:** `jcmd <pid> GC.heap_dump /tmp/heap.hprof` (preferred), or `jmap -dump:live,format=b,file=heap.hprof <pid>`. A dump pauses the JVM, so do it on one instance.
3. **Look at the trend first:** `jstat -gcutil <pid> 5000` or GC logs. A saw-tooth with a flat floor is healthy. A floor that **keeps rising** is a leak.
4. **Analyse:** open the `.hprof` in **Eclipse MAT** or VisualVM. Use *Leak Suspects*, then the **dominator tree** (largest retained sets) and *Path to GC Roots* (excluding weak references) to see who holds the objects.
5. **Fix the retention**, not the symptom, then verify under load with the heap-after-GC trend.

## Common leak patterns and fixes

```java
// 1. Unbounded static cache
static final Map<String, Report> CACHE = new HashMap<>();      // grows forever
// Fix: bounded cache with eviction (Caffeine, LinkedHashMap with removeEldestEntry), or TTL

// 2. ThreadLocal in a thread pool: the pooled thread lives forever, so its value does too
private static final ThreadLocal<byte[]> BUF = ThreadLocal.withInitial(() -> new byte[1 << 20]);
// Fix: always BUF.remove() in finally; or avoid ThreadLocal with pooled threads

// 3. Listener never unregistered
eventBus.register(this);                                        // object can never be collected
// Fix: unregister on close or use weak listeners

// 4. Loading everything
List<Order> all = orderRepository.findAll();                    // millions of rows
// Fix: pagination, streaming/cursor, projections, process in chunks

// 5. Unclosed resources
InputStream in = new FileInputStream(f);                        // leaks native memory and handles
// Fix: try-with-resources
```

Also look for `String.intern()` abuse, huge JSON payloads buffered fully, `substring` on huge strings holding references (pre-Java 7u6 behaviour), and many `Hibernate` entities kept in a long-lived persistence context.

## Java OOM vs container OOM-kill

A pod showing `OOMKilled` / exit code **137** is killed by the **kernel** when the whole process exceeds the container's memory limit. There may be **no Java stack trace at all**. The JVM uses more than the heap: metaspace, thread stacks (about 1 MB each), direct buffers, code cache, GC structures. Setting `-Xmx` equal to the container limit guarantees a kill.

- Use `-XX:MaxRAMPercentage=70` (or similar) and leave headroom.
- Enable Native Memory Tracking when needed: `-XX:NativeMemoryTracking=summary` then `jcmd <pid> VM.native_memory summary`.

## Interview questions

````qa
Q: How would you fix an OutOfMemoryError?
A: First read the exact error type. For heap space: get a heap dump (`-XX:+HeapDumpOnOutOfMemoryError` or `jcmd GC.heap_dump`), open it in Eclipse MAT, inspect the leak suspects and dominator tree, and follow the path to GC roots to find what retains the objects. Fix the retention (bound caches, unregister listeners, clear ThreadLocals, paginate queries, close resources) and verify that heap usage after a full GC stays flat. Increasing `-Xmx` is only a stopgap if the data is legitimately large.

Q: How do you tell a memory leak from simply having too little heap?
A: Plot heap occupancy after full GCs over time. A rising floor means growing live data (a leak or unbounded growth). A flat floor close to the max means the live set is simply large for the configured heap.

Q: What is "GC overhead limit exceeded"?
A: The JVM is spending most of its time in GC (over about 98%) while recovering under 2% of the heap, so it throws this error instead of crawling along. The root cause is the same as heap exhaustion: the heap is nearly full of live objects.

Q: What does "unable to create new native thread" mean?
A: The OS or container refused to create another thread. Suspect a thread leak (unbounded `new Thread`, cached pools without limits), too many pools, a low `ulimit -u` or insufficient native memory, and take thread dumps to see what the threads are doing.

Q: My Kubernetes pod is OOMKilled but there is no OutOfMemoryError in the logs. Why?
A: The kernel killed the process because total memory (heap plus metaspace, thread stacks, direct buffers, code cache) exceeded the container limit. The JVM never got to throw. Lower the heap with `MaxRAMPercentage`, check native memory with NMT and review thread and buffer usage.

Q: Give examples of memory leaks in Java.
A: A static `Map` used as a cache without eviction, listeners/callbacks not removed, `ThreadLocal` values in pooled threads, un-closed streams or connections, long-lived sessions or persistence contexts, and class loader leaks that keep Metaspace growing.

Q: How do you analyse a heap dump?
A: Open it in Eclipse MAT or VisualVM, run the Leak Suspects report, look at the dominator tree to see which objects retain the most memory, then use "Path to GC Roots" to see the reference chain that prevents collection.

Q: What JVM flags would you set on a production service for diagnostics?
A: `-XX:+HeapDumpOnOutOfMemoryError`, `-XX:HeapDumpPath`, `-XX:+ExitOnOutOfMemoryError`, GC logging via `-Xlog:gc*`, `-XX:MaxRAMPercentage` in containers, and optionally JFR for continuous profiling.
````

## Knowledge check

````quiz
Q: The heap-after-full-GC floor rises steadily over 24 hours and the service eventually throws `Java heap space`. Most likely:
- The heap is too large
+ A leak: objects are still reachable but no longer needed
- The metaspace is full
- Too many CPU cores
E: A rising floor after full GCs is the signature of retained, growing live data.

Q: A pod dies with exit code 137 and no Java exception. What is the best first suspect?
- A deadlock
- `StackOverflowError`
+ Total process memory exceeded the container limit
- A missing heap dump flag
E: The kernel OOM-killed the process, so the JVM could not report anything.

Q: Which is the right fix for a `ThreadLocal` leak in a thread pool?
- Increase `-Xmx`
+ Call `remove()` in a finally block when the work is done
- Use `System.gc()`
- Make the ThreadLocal non-static
E: Pooled threads never die, so a value set and never removed stays reachable.
````

## Quick revision

- Read the exact OOM message: heap, GC overhead, Metaspace, native thread, direct buffer.
- Workflow: heap dump flags, trend of heap after GC, MAT dominator tree, path to GC roots, fix retention, verify.
- Leaks = reachable but useless: static caches, listeners, ThreadLocal, unclosed resources.
- Exit 137 / OOMKilled = container limit, not a Java OOM. Use `MaxRAMPercentage`.
- **Trap:** raising `-Xmx` is not a fix for a leak.
