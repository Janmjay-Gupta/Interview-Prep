---
id: jmm-volatile
title: Java Memory Model, volatile and happens-before
subject: java
group: concurrency
order: 1
level: Advanced
frequency: high
tags: jmm, memory model, volatile, happens-before, visibility, atomicity, reordering, double-checked locking, atomic, cas
summary: Why threads can see stale values, what happens-before guarantees, what volatile does and does not give you, and why double-checked locking needs volatile.
---

## What it is and why it exists

Modern CPUs keep values in **registers and per-core caches**, and both compilers and CPUs **reorder** instructions for speed. Without rules, one thread's write might never be seen by another thread, or be seen out of order. The **Java Memory Model (JMM)** is the contract that says *when* a write by one thread is guaranteed to be visible to a read in another.

Three separate problems, often confused:

| Problem | Meaning | Fix |
| --- | --- | --- |
| **Visibility** | A write is not seen by other threads | `volatile`, `synchronized`, `final`, atomics |
| **Atomicity** | A multi-step action (`count++`) interleaves with other threads | `synchronized`, locks, atomic classes |
| **Ordering** | Instructions are reordered so another thread sees effects out of order | `volatile`, `synchronized`, happens-before rules |

## Fundamentals: happens-before

If action A **happens-before** action B, then A's effects are visible to B. The JMM defines these edges:

- **Program order:** within one thread, earlier statements happen-before later ones.
- **Monitor lock:** an `unlock` of a monitor happens-before every later `lock` of the *same* monitor.
- **Volatile:** a write to a `volatile` field happens-before every later read of that field.
- **Thread start/join:** `Thread.start()` happens-before everything in the started thread; everything in a thread happens-before another thread's successful `join()` on it.
- **Final fields:** once a constructor finishes, other threads see correctly initialised `final` fields (if `this` did not escape).
- **Transitivity:** A before B and B before C means A before C.

```mermaid
sequenceDiagram
  participant W as Writer thread
  participant V as volatile ready
  participant R as Reader thread
  W->>W: data = 42 (plain write)
  W->>V: ready = true (volatile write)
  R->>V: read ready (volatile read sees true)
  R->>R: read data, guaranteed to see 42
```

The plain write to `data` becomes visible because it happens-before the volatile write (program order), which happens-before the volatile read, which happens-before the read of `data` (transitivity). This is called **safe publication**.

## volatile: what you get and what you do not

`volatile` gives you **visibility** and **ordering** (no reordering of surrounding accesses across it). It does **not** give **atomicity** for compound actions. `volatile int count; count++` is three steps (read, add, write), so two threads can both read 5 and both write 6.

```java title="VisibilityDemo.java" run
import java.util.concurrent.atomic.AtomicInteger;

public class VisibilityDemo {
    static volatile int volatileCount;
    static int syncCount;
    static final AtomicInteger atomic = new AtomicInteger();
    static final Object lock = new Object();

    static void runTwice(Runnable r) throws InterruptedException {
        Thread a = new Thread(r), b = new Thread(r);
        a.start(); b.start(); a.join(); b.join();
    }

    public static void main(String[] args) throws Exception {
        runTwice(() -> { for (int i = 0; i < 100_000; i++) volatileCount++; });
        runTwice(() -> { for (int i = 0; i < 100_000; i++) synchronized (lock) { syncCount++; } });
        runTwice(() -> { for (int i = 0; i < 100_000; i++) atomic.incrementAndGet(); });

        System.out.println("volatile never exceeds 200000: " + (volatileCount <= 200_000));
        System.out.println("synchronized: " + syncCount);
        System.out.println("atomic: " + atomic.get());
    }
}
```

```output
volatile never exceeds 200000: true
synchronized: 200000
atomic: 200000
```

The volatile counter usually ends **below** 200,000 (lost updates), while `synchronized` and `AtomicInteger` are exact. `AtomicInteger` uses a hardware **compare-and-swap (CAS)** loop: read the value, compute, and write only if nobody changed it, otherwise retry. Under extreme contention `LongAdder` is faster because it spreads updates over several cells.

## Double-checked locking and why volatile is required

```java
class Singleton {
    private static volatile Singleton instance;          // volatile is essential
    static Singleton get() {
        if (instance == null) {                          // 1st check, no lock
            synchronized (Singleton.class) {
                if (instance == null) instance = new Singleton();   // 2nd check
            }
        }
        return instance;
    }
}
```

`instance = new Singleton()` is really three steps: allocate memory, run the constructor, assign the reference. Without `volatile`, the JIT or CPU may reorder to **assign the reference before the constructor finishes**. Another thread then passes the first check, sees a non-null but **half-constructed** object and uses it. `volatile` forbids that reordering.

> [!TRAP]
> Simpler and just as lazy: the **initialization-on-demand holder idiom** (a private static nested class holding the instance) or an `enum` singleton. Class initialisation is already thread-safe and creates a happens-before edge.

## Real-world usage

- **Status flags** (`volatile boolean running`) written by one thread, read by others: the textbook valid use.
- **Immutable objects** are safe to share because all fields are `final`: no synchronisation is needed once safely published.
- Configuration reloads: build a new immutable config object, then publish it through a `volatile` reference.
- Prefer higher-level tools (`ConcurrentHashMap`, `BlockingQueue`, `Atomic*`, `Lock`) to hand-rolled visibility reasoning.

## Interview questions

````qa
Q: Explain the Java Memory Model.
A: The JMM specifies how threads interact through memory: when a write by one thread must be visible to another and which reorderings are allowed. It does this with the happens-before relation (program order, monitor unlock/lock, volatile write/read, thread start/join, final field freeze). If there is no happens-before edge between a write and a read, the read may see a stale or reordered value.

Q: What does volatile guarantee?
A: Visibility: a read of a volatile variable sees the latest write to it. Ordering: writes before a volatile write are visible to a thread that later reads the variable, and the compiler/CPU may not reorder across it. It does not make compound operations such as `count++` atomic and does not provide mutual exclusion.

Q: volatile vs synchronized?
A: `synchronized` gives mutual exclusion, visibility and ordering over a whole block, and can guard compound actions; it can block. `volatile` only gives visibility and ordering for a single variable, never blocks, and cannot make read-modify-write atomic.

Q: Why is `count++` not thread-safe even if count is volatile?
A: It compiles to read, increment, write. Two threads can both read the same value and both write the same result, losing one update. Use `AtomicInteger`, `LongAdder`, or `synchronized`.

Q: Why does double-checked locking need volatile?
A: Object creation can be reordered so the reference is published before the constructor completes. Another thread may see a non-null reference to a partially built object. `volatile` prevents that reordering and gives safe publication.

Q: What is happens-before?
A: A guarantee that if action A happens-before action B, A's effects are visible to B and A is ordered before it. It is not about wall-clock time; it is about the edges the JMM defines.

Q: What is a CAS operation?
A: Compare-and-swap is an atomic CPU instruction that updates a variable only if it still holds an expected value. `AtomicInteger` loops on it. It avoids locks but can retry under contention and suffers the ABA problem (value changed and changed back), addressed by `AtomicStampedReference`.

Q: How do final fields help thread safety?
A: The JMM guarantees that after a constructor completes, any thread that sees a reference to the object also sees the correctly initialised values of its final fields, without synchronisation, provided `this` did not escape during construction.

Q: What is a race condition vs a data race?
A: A data race is an unsynchronised conflicting access (at least one write) to the same variable, a JMM-level term. A race condition is a logic bug where correctness depends on timing, and can occur even with no data race (for example check-then-act on a synchronized map).
````

## Knowledge check

````quiz
Q: A `volatile boolean stop` is written by thread A and read in a loop by thread B. Is B guaranteed to eventually see `true`?
+ Yes, a volatile write is visible to subsequent reads
- No, the value may stay cached forever
- Only if both threads use the same CPU core
- Only if the loop calls `Thread.sleep`
E: Volatile prevents caching of the value in registers or core-local caches from hiding the update.

Q: Two threads each execute `counter++` 100,000 times on a `volatile int`. The final value is:
- Exactly 200,000
+ Possibly less than 200,000
- Always 100,000
- Throws an exception
E: Volatile does not make `++` atomic.

Q: In double-checked locking, what does `volatile` on the instance field prevent?
- Two threads entering the synchronized block
+ Another thread seeing a reference to an object whose constructor has not finished
- Garbage collection of the singleton
- Serialization of the singleton
E: It forbids the reordering of reference publication before construction.
````

## Quick revision

- Visibility, atomicity, ordering are different problems.
- Happens-before edges: program order, monitor, volatile, start/join, final, transitivity.
- `volatile` = visibility + ordering, **not** atomicity. Use atomics or locks for `++`.
- DCL needs `volatile`; the holder idiom or enum avoids the issue.
- **Trap:** "volatile makes the variable thread-safe" is only true for single reads and writes.
