---
id: jvm-memory-gc
title: JVM memory model and garbage collection
subject: java
group: jvm
order: 1
level: Advanced
frequency: high
tags: jvm, heap, stack, metaspace, garbage collection, g1, zgc, young generation, eden, survivor, gc roots, string pool, stop-the-world
summary: Where objects, stack frames and class metadata live, how reachability and generational collection work, and how G1 and ZGC differ in what they trade.
---

## What it is and why it exists

The JVM manages memory for you: it allocates objects and reclaims the ones nothing can reach. Understanding the **layout** tells you what an `OutOfMemoryError` or `StackOverflowError` really means. Understanding the **collector** tells you why a service pauses and how to tune it.

## Runtime memory areas

```mermaid
flowchart TB
  subgraph shared["Shared by all threads"]
    direction TB
    subgraph heap["Heap (GC managed)"]
      direction LR
      subgraph young["Young generation"]
        direction LR
        E["Eden"] --- S0["Survivor 0"] --- S1["Survivor 1"]
      end
      OLD["Old generation (tenured)"]
    end
    META["Metaspace (native memory)<br/>class metadata, method bytecode info"]
    CC["Code cache (JIT-compiled code)"]
  end
  subgraph perthread["Per thread"]
    direction TB
    ST["Stack: one frame per method call<br/>locals, operand stack, references"]
    PC["Program counter"]
  end
```

| Area | Holds | Failure |
| --- | --- | --- |
| **Heap** | All objects and arrays, including the **string pool** (moved from PermGen to the heap in Java 7) | `OutOfMemoryError: Java heap space` |
| **Stack** (per thread) | Frames with local variables (primitives and **references**), not the objects themselves | `StackOverflowError` (deep or infinite recursion) |
| **Metaspace** | Class metadata. Native memory, replaced PermGen in Java 8; grows until `-XX:MaxMetaspaceSize` or the OS limit | `OutOfMemoryError: Metaspace` (class loader leaks, heavy dynamic proxies/codegen) |
| **Direct buffers, thread stacks, code cache** | Off-heap memory | "unable to create native thread", direct buffer OOM, or container OOM-kill |

`int x = 5` in a method lives in the stack frame. `new Order()` puts the object on the heap and a *reference* to it in the frame.

## Fundamentals: how the collector decides what to free

An object is **garbage when it is unreachable** from any **GC root**: local variables on live thread stacks, static fields, JNI references and active threads. The collector traces from the roots (mark), then reclaims everything not marked. Reference counting is *not* used, so cycles are collected fine.

### Generational hypothesis

Most objects die young. So the heap is split:

1. New objects are allocated in **Eden**.
2. When Eden fills, a **minor GC** copies the survivors to a Survivor space (and bumps their age). Dead objects cost nothing because only live ones are copied.
3. Objects that survive enough minor GCs (the tenuring threshold, up to 15) are **promoted to the old generation**.
4. The old generation is collected less often, with a more expensive collection ("major"/"mixed"/"full" depending on the collector).

Every collector has **stop-the-world (STW)** phases where application threads pause. The goal of modern collectors is to shrink or hide those pauses.

## The collectors that matter

| Collector | Flag | Strategy | Choose when |
| --- | --- | --- | --- |
| **G1** (default since Java 9) | `-XX:+UseG1GC` | Heap split into equal **regions**; collects regions with the most garbage first; targets a pause goal (`-XX:MaxGCPauseMillis`, default 200 ms) | General-purpose services, heaps of a few GB to tens of GB |
| **Parallel** | `-XX:+UseParallelGC` | Multi-threaded STW collection for **max throughput** | Batch jobs where pauses do not matter |
| **ZGC** | `-XX:+UseZGC` | Mostly **concurrent**, pauses typically well under a few milliseconds regardless of heap size (production since Java 15; a generational mode arrived in Java 21) | Latency-sensitive services, very large heaps |
| **Serial** | `-XX:+UseSerialGC` | Single-threaded | Tiny heaps, small containers |

> [!NOTE]
> G1 treats very large objects (half a region or more) as **humongous** and allocates them directly in the old generation, which can trigger early collections. Large arrays and big buffers are the usual cause.

## Code you can run

```java title="StackVsHeap.java" run
public class StackVsHeap {
    static int depth = 0;

    static void recurse() { depth++; recurse(); }

    public static void main(String[] args) {
        try {
            recurse();
        } catch (StackOverflowError e) {
            System.out.println("StackOverflowError caught, depth > 1000: " + (depth > 1000));
        }

        Object[] heapObjects = new Object[3];
        for (int i = 0; i < heapObjects.length; i++) heapObjects[i] = new Object();
        heapObjects = null;      // objects are now unreachable and eligible for GC
        System.out.println("references dropped; GC may reclaim the objects any time");
    }
}
```

```output
StackOverflowError caught, depth > 1000: true
references dropped; GC may reclaim the objects any time
```

## Practical tuning and observability

- **Heap size:** set `-Xms` equal to `-Xmx` in services to avoid resize pauses. In containers prefer `-XX:MaxRAMPercentage` (for example 70) so the heap respects the container limit and leaves room for metaspace, thread stacks and direct memory.
- **Log GC:** `-Xlog:gc*:file=gc.log` (unified logging, Java 9+). Look at pause times, frequency, and **heap occupancy after a full GC**: if it keeps rising you have a leak.
- **Tools:** `jstat -gcutil <pid> 1000`, `jcmd <pid> GC.heap_info`, Java Flight Recorder (JFR), VisualVM.
- **Tune last:** most latency problems are allocation-rate or leak problems in code, not flags.

## Interview questions

````qa
Q: Explain the JVM memory areas.
A: The heap holds objects and arrays (young generation with Eden and two Survivor spaces, plus the old generation) and the string pool. Each thread has a stack of frames holding locals and references. Metaspace (native memory since Java 8) holds class metadata. There are also the code cache for JIT code and off-heap memory such as direct buffers and thread stacks.

Q: Explain how garbage collection works internally.
A: The collector marks everything reachable from GC roots (thread stacks, statics, JNI refs) and reclaims the rest. Generational collectors allocate in Eden, copy survivors to Survivor spaces on minor GCs, and promote long-lived objects to the old generation, which is collected less often. G1 does this by region, collecting the regions with the most garbage first, and uses mostly concurrent marking to keep pauses within a target.

Q: What are GC roots?
A: Starting points of reachability: local variables and parameters in active stack frames, static fields of loaded classes, active threads, JNI global references and some internal JVM structures.

Q: Stack vs heap?
A: The stack is per thread, stores frames with primitives and references, is freed automatically when a method returns, is small (so deep recursion overflows it) and is fast. The heap is shared, stores objects, is garbage collected and is much larger.

Q: What replaced PermGen and what is different?
A: Metaspace in Java 8. It lives in native memory and grows dynamically instead of having a fixed size inside the heap, though it can still run out (`-XX:MaxMetaspaceSize` or the OS limit), typically through class loader leaks.

Q: G1 vs ZGC vs Parallel?
A: Parallel maximises throughput with long stop-the-world pauses. G1 balances throughput and pause time using regions and a pause goal and is the default. ZGC does almost all work concurrently, giving very short pauses at some throughput and memory cost; it suits latency-critical services and big heaps.

Q: What is a stop-the-world pause?
A: A phase where the JVM halts all application threads at a safepoint so the collector can safely move or inspect objects. Longer pauses mean higher tail latency.

Q: Is `System.gc()` guaranteed to run garbage collection?
A: No, it is only a hint, and some JVMs ignore it or it can trigger an expensive full GC. Do not use it in application code; `-XX:+DisableExplicitGC` exists for that reason.

Q: What causes a memory leak in a garbage-collected language?
A: Objects that are still reachable but no longer needed: static collections that only grow, caches without eviction, listeners never unregistered, `ThreadLocal` values kept alive in pooled threads, and unclosed resources or class loaders.

Q: Where do Strings live?
A: String objects are on the heap, and the string pool (interned literals) has been on the heap since Java 7. `intern()` returns the pooled instance.

Q: How do you find out why GC pauses are long?
A: Enable GC logging, check pause type and duration, heap occupancy and allocation rate. Take a heap dump or JFR recording to find what allocates or retains memory, and only then consider switching collector or tuning region/pause settings.
````

## Knowledge check

````quiz
Q: Which area stores the local variable `Order o = new Order();` and the object it points to?
+ The reference `o` in the thread stack frame, the `Order` object on the heap
- Both on the stack
- Both on the heap
- The reference in metaspace
E: Frames hold primitives and references; objects live on the heap.

Q: What does `OutOfMemoryError: Metaspace` most often indicate?
- Too many large arrays
+ A class loader leak or excessive dynamic class generation
- An infinite recursion
- A full old generation
E: Class metadata accumulates when classes cannot be unloaded.

Q: Which collector is the default in modern JDKs (Java 9 and later)?
- Parallel
- Serial
+ G1
- ZGC
E: G1 became the default in Java 9.
````

## Quick revision

- Heap: Eden + 2 survivors + old. Stack per thread. Metaspace native. String pool on heap.
- Garbage = unreachable from GC roots. Generational: minor GC copies survivors; promote at age threshold.
- G1 default (regions, pause goal), Parallel for throughput, ZGC for tiny pauses.
- Containers: use `MaxRAMPercentage`; watch heap-after-full-GC trend for leaks.
- **Trap:** `System.gc()` is a hint, not a command.
