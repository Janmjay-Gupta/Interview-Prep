---
id: forkjoin-parallel-streams
title: ForkJoinPool, work stealing and how parallel streams use it
subject: java
group: functional
order: 4
level: Advanced
frequency: high
tags: forkjoinpool, work stealing, recursivetask, fork join, parallel streams, common pool, spliterator, parallelism, divide and conquer
summary: How ForkJoinPool splits work with fork and join, why work stealing keeps cores busy, how parallel streams ride on the common pool, and exactly when to use them or avoid them.
---

## What it is and why it exists

A normal thread pool has one shared queue: every worker contends on it, and a task that waits for subtasks blocks its thread. **ForkJoinPool** (Java 7) is built for **divide and conquer**: a big task splits itself into smaller ones (**fork**), the pieces run in parallel, and their results are combined (**join**). It uses **work stealing** so idle threads help busy ones.

## Internal working

```mermaid
flowchart TB
  T["compute(): is the range small enough?"] -- "yes" --> D["compute directly"]
  T -- "no" --> S["split into left and right"]
  S --> F["left.fork(): push onto my deque"]
  S --> R["right.compute(): do it myself"]
  F --> J["left.join(): wait, or run it myself if not stolen"]
  R --> J
  J --> C["combine results"]
```

- Each worker thread owns a **double-ended queue (deque)** of tasks. It pushes and pops its **own** tasks from one end (LIFO, so recent small subtasks stay hot in cache).
- When a worker runs out of work it **steals from the opposite end** of another worker's deque (the oldest, largest tasks), so stealing is rare and low-contention. That keeps all cores busy even when subtasks are uneven.
- `join()` does not just block: the worker can **run other tasks** while waiting (helping), so a few threads handle deep recursion without deadlock.
- The standard shape: `fork` one half, `compute` the other half **directly** in the current thread, then `join`. Never `fork` both and `join` immediately: it wastes a thread.
- Choose a **threshold**: below it, solve sequentially. Too small and task overhead dominates; too large and parallelism is wasted.

```java title="ForkJoinDemo.java" run
import java.util.Arrays;
import java.util.concurrent.ForkJoinPool;
import java.util.concurrent.RecursiveTask;

public class ForkJoinDemo {
    static class SumTask extends RecursiveTask<Long> {
        static final int THRESHOLD = 10_000;                  // below this size, just compute directly
        final int[] a; final int lo, hi;
        SumTask(int[] a, int lo, int hi) { this.a = a; this.lo = lo; this.hi = hi; }

        @Override protected Long compute() {
            if (hi - lo <= THRESHOLD) {
                long s = 0;
                for (int i = lo; i < hi; i++) s += a[i];
                return s;
            }
            int mid = (lo + hi) >>> 1;
            SumTask left = new SumTask(a, lo, mid), right = new SumTask(a, mid, hi);
            left.fork();                                      // push the left half onto this worker's deque (others may steal it)
            long r = right.compute();                         // do the right half ourselves, no thread wasted waiting
            return left.join() + r;                           // then wait for (or run) the left half
        }
    }

    public static void main(String[] args) {
        int[] a = new int[1_000_000];
        for (int i = 0; i < a.length; i++) a[i] = i + 1;

        ForkJoinPool pool = new ForkJoinPool(4);
        long result = pool.invoke(new SumTask(a, 0, a.length));
        System.out.println("sum = " + result);
        System.out.println("matches sequential: " + (result == Arrays.stream(a).asLongStream().sum()));
        System.out.println("common pool parallelism > 0: " + (ForkJoinPool.commonPool().getParallelism() > 0));
        pool.shutdown();
    }
}
```

```output
sum = 500000500000
matches sequential: true
common pool parallelism > 0: true
```

Use `RecursiveTask<V>` when the task returns a value and `RecursiveAction` when it does not.

## The common pool and parallel streams

`ForkJoinPool.commonPool()` is a JVM-wide shared pool with parallelism about `cores - 1` (the submitting thread also helps). **Parallel streams** and the default `CompletableFuture.supplyAsync` use it.

A parallel stream works like this:

1. The stream's **`Spliterator`** recursively splits the source into chunks (`trySplit`).
2. Chunks become ForkJoin tasks that run the *whole intermediate pipeline* on their chunk.
3. Partial results are merged with the collector's **combiner** (or `reduce`'s combiner).

So parallel streams are exactly the sum example above, written for you. How well it works depends on the source's splitting: `ArrayList`, arrays and `IntStream.range` split evenly and cheaply; `LinkedList`, `Stream.iterate` and I/O-based sources split badly.

## Where to use parallel streams, and where not to

**Good fit (all should be true):**
- Large data set (tens of thousands of elements or more) **and** non-trivial CPU work per element.
- Source splits well (`ArrayList`, array, range).
- Operations are **stateless, non-interfering and associative** (`map`, `filter`, `sum`, `reduce`).
- No blocking calls, no shared mutable state, and you accept that the order is not preserved unless you ask.
- You measured: parallel is faster in a benchmark on production-like data.

**Avoid when:**
- **Blocking I/O** inside (HTTP, DB, file): it occupies the shared common pool and starves every other parallel stream and default `CompletableFuture` in the JVM.
- Small collections or trivial per-element work (the split/merge overhead dominates).
- Ordered or stateful operations (`sorted`, `limit`, `findFirst`, `forEachOrdered`) that force coordination.
- A server handling many concurrent requests: cores are already busy, so parallelism inside each request does not add capacity.
- Side effects such as adding to a shared `ArrayList` (a data race).

**Using a dedicated pool:** wrapping `pool.submit(() -> list.parallelStream()...).get()` makes the parallel tasks run in your own `ForkJoinPool`. This works in practice but is an implementation detail rather than a documented guarantee, so prefer explicit `ForkJoinTask`s or an executor for important workloads.

> [!TRAP]
> "Parallel streams make everything faster" is the wrong answer. Typical benchmarks show parallel being **slower** for small inputs, and harmful when it blocks the common pool.

## Interview questions

````qa
Q: Explain the internal working of ForkJoinPool.
A: It runs divide-and-conquer tasks. Each worker thread has its own deque of tasks: it pushes forked subtasks and pops its own work from one end, while idle workers steal the oldest tasks from the other end of other workers' deques (work stealing). `fork()` schedules a subtask, `join()` waits for its result but can help run other tasks meanwhile. Tasks split until a threshold and then compute sequentially.

Q: What is work stealing and why is it efficient?
A: Idle threads take queued tasks from busy threads' deques. Owners use one end and thieves the other, so contention is low, and stealing older tasks tends to grab large chunks of work. It balances uneven workloads automatically.

Q: How do parallel streams work internally?
A: A parallel terminal operation splits the source with its Spliterator into chunks, runs each chunk's pipeline as ForkJoinPool tasks on the common pool, and combines the partial results with the collector's combiner or reduce function.

Q: What is the difference between streams and parallel streams, and where would you use parallel streams?
A: A sequential stream processes elements one at a time on the calling thread; a parallel stream splits the work across the common ForkJoinPool. Use parallel for large, CPU-bound, stateless operations on splittable sources, after measuring. Avoid it for blocking I/O, small data, ordered or stateful operations, and shared mutable state.

Q: What is the common pool and what are the risks of using it?
A: A JVM-wide ForkJoinPool shared by parallel streams and default CompletableFuture async tasks, sized around cores minus one. Blocking or long-running tasks there starve other users of the pool, so use your own executor for blocking work.

Q: RecursiveTask vs RecursiveAction?
A: RecursiveTask returns a result from `compute()`, RecursiveAction returns nothing. Both are ForkJoinTasks that fork subtasks and join them.

Q: ForkJoinPool vs ThreadPoolExecutor?
A: ThreadPoolExecutor has a shared queue and is suited to independent tasks. ForkJoinPool has per-worker deques with work stealing and join-helping, suited to recursive tasks that spawn subtasks, and also backs parallel streams.

Q: How do you choose the threshold for splitting?
A: So that each leaf does enough work to outweigh the overhead of creating and scheduling a task, but there are enough leaves (several times the core count) to balance load. It is tuned by measurement.
````

## Knowledge check

````quiz
Q: In the standard fork/join pattern, what should a task do with its two halves?
- `fork()` both and `join()` immediately
+ `fork()` one half, `compute()` the other directly, then `join()` the first
- Run both sequentially
- `join()` before `fork()`
E: Computing one half in the current thread avoids wasting a worker.

Q: Which operation is a bad idea in a parallel stream?
- `mapToInt(...).sum()` over a large `ArrayList`
+ A blocking HTTP call per element
- `filter` with a pure predicate
- `IntStream.range(0, 1_000_000).parallel().sum()`
E: It ties up the shared common pool.

Q: How do idle ForkJoin workers get work?
+ They steal tasks from the opposite end of another worker's deque
- From a single shared queue
- By creating new threads per task
- By the main thread assigning them
E: Work stealing balances load with low contention.
````

## Quick revision

- ForkJoinPool: per-worker deques, `fork`/`join`, work stealing, join helps run other tasks.
- Parallel streams = Spliterator splitting + common pool tasks + combiner.
- Use for large, CPU-bound, stateless work on splittable sources; never for blocking I/O.
- **Trap:** the common pool is shared by the whole JVM.
