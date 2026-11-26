---
id: concurrent-collections
title: ConcurrentHashMap and fail-fast vs fail-safe iterators
subject: java
group: collections
order: 3
level: Core
frequency: high
tags: concurrenthashmap, copyonwritearraylist, fail-fast, fail-safe, modcount, weakly consistent, cas, thread safety
summary: How ConcurrentHashMap achieves concurrency without a global lock, why check-then-act still races, and what fail-fast, fail-safe and weakly consistent iterators really mean.
---

## What it is and why it exists

A plain `HashMap` corrupts under concurrent writes. The old fix, `Hashtable` or `Collections.synchronizedMap`, wraps every method in **one lock**, so all threads queue up even when touching unrelated keys. `ConcurrentHashMap` (CHM) gives thread safety with much finer-grained locking and **lock-free reads**, which is why it is the default shared map in services.

## Internal working (Java 8 and later)

CHM keeps a table of buckets like HashMap, but coordinates writers per bucket:

```mermaid
flowchart TD
  P["put(key, value)"] --> H["spread hash, find bucket"]
  H --> E{"bucket empty?"}
  E -- "yes" --> CAS["CAS the new node in<br/>no lock taken"]
  E -- "no" --> M{"bucket being resized?<br/>(forwarding node)"}
  M -- "yes" --> HELP["help transfer, then retry"]
  M -- "no" --> SYNC["synchronized on the first node of that bucket<br/>walk list or tree, insert or replace"]
  CAS --> CNT["update size via striped counters<br/>(LongAdder-style cells)"]
  SYNC --> CNT
```

- **Empty bucket:** a single compare-and-swap (CAS) publishes the node. No lock.
- **Occupied bucket:** `synchronized` on that bucket's head node only. Writers to other buckets proceed in parallel.
- **Reads (`get`) never lock.** Node values and `next` pointers are `volatile`, so readers see a consistent chain.
- **Size** is a sum of striped counter cells, so many threads do not contend on one counter. `size()` is therefore an estimate while updates are in flight; `mappingCount()` returns a `long`.
- **Resize** is cooperative: threads that touch a moving bucket help transfer it.
- Java 7 used 16 `Segment` locks (each a `ReentrantLock`). Java 8 replaced that with the per-bucket scheme above, plus tree bins like HashMap.

> [!WHY]
> **Why no null keys or values?** In a concurrent map `get(k) == null` must unambiguously mean "absent". If null values were allowed you could not tell "absent" from "present with null" without a second, racy `containsKey` call.

## The trap: individual operations are atomic, sequences are not

```java
// BROKEN: two threads can both see "absent" and both put
if (!map.containsKey(k)) map.put(k, compute());

// Correct: one atomic operation
map.computeIfAbsent(k, key -> compute());
map.merge(word, 1, Integer::sum);
```

Rules for `compute*`/`merge`: the function should be **short and side-effect free**, because it runs while a bucket lock is held, and it **must not modify the same map**. Doing so can throw `IllegalStateException: Recursive update` or deadlock/livelock.

## Code you can run

```java title="ConcurrentCounting.java" run
import java.util.concurrent.ConcurrentHashMap;

public class ConcurrentCounting {
    public static void main(String[] args) throws Exception {
        ConcurrentHashMap<String, Integer> counts = new ConcurrentHashMap<>();
        Thread[] threads = new Thread[4];
        for (int i = 0; i < threads.length; i++) {
            threads[i] = new Thread(() -> {
                for (int j = 0; j < 1000; j++) counts.merge("hits", 1, Integer::sum);   // atomic read-modify-write
            });
            threads[i].start();
        }
        for (Thread t : threads) t.join();
        System.out.println(counts.get("hits"));
    }
}
```

```output
4000
```

Replace `merge` with `counts.put("hits", counts.getOrDefault("hits", 0) + 1)` and the result will usually be **less than 4000**: each call is atomic, the read-then-write pair is not.

## Fail-fast, fail-safe and weakly consistent iterators

| Kind | Examples | Behaviour while the collection changes |
| --- | --- | --- |
| Fail-fast | `ArrayList`, `HashMap`, `HashSet` | Throws `ConcurrentModificationException` on a best-effort basis |
| Snapshot | `CopyOnWriteArrayList` | Iterates a frozen copy: never throws, never sees later changes |
| Weakly consistent | `ConcurrentHashMap`, `ConcurrentLinkedQueue` | Never throws; may or may not reflect changes made after the iterator was created |

**How fail-fast works:** every structural change (add, remove) increments a `modCount` field. An iterator stores `expectedModCount` when it is created and compares it inside `next()`. A mismatch throws. It is a **debugging aid**, not a guarantee, since another thread's change may not be visible yet.

"Fail-safe" is not an official Java term. Prefer "snapshot" and "weakly consistent". `CopyOnWriteArrayList` copies the whole backing array on **every write**, so it is excellent for read-mostly data (listeners, config) and terrible for write-heavy lists.

```java title="FailFastDemo.java" run
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;

public class FailFastDemo {
    public static void main(String[] args) {
        List<Integer> list = new ArrayList<>(List.of(1, 2, 3, 4));
        try {
            for (Integer x : list) if (x == 2) list.remove(x);
        } catch (ConcurrentModificationException e) {
            System.out.println("CME while removing inside for-each");
        }

        List<Integer> three = new ArrayList<>(List.of(1, 2, 3));
        for (Integer x : three) if (x == 2) three.remove(x);      // removing the second-to-last element
        System.out.println("no CME, list = " + three);

        List<Integer> safe = new ArrayList<>(List.of(1, 2, 3, 4));
        safe.removeIf(x -> x % 2 == 0);                          // the correct way
        System.out.println(safe);

        List<Integer> cow = new CopyOnWriteArrayList<>(List.of(1, 2, 3));
        int seen = 0;
        for (Integer x : cow) { cow.add(x * 10); seen++; }
        System.out.println("seen " + seen + ", final " + cow);
    }
}
```

```output
CME while removing inside for-each
no CME, list = [1, 3]
[1, 3]
seen 3, final [1, 2, 3, 10, 20, 30]
```

> [!TRAP]
> The second case is a classic follow-up. Removing the **second-to-last** element shrinks `size` so that `hasNext()` (which only compares `cursor != size`) returns false. The loop ends before `next()` can check `modCount`, so no exception is thrown even though the code is still wrong.

## Which concurrent structure when

- **Shared cache / counters:** `ConcurrentHashMap` with `merge`/`compute`. Use `LongAdder` for very hot counters.
- **Read-mostly lists:** `CopyOnWriteArrayList`.
- **Producer-consumer:** `BlockingQueue` (`ArrayBlockingQueue`, `LinkedBlockingQueue`).
- **Sorted and concurrent:** `ConcurrentSkipListMap`.
- **Need a consistent snapshot of the whole map:** CHM cannot give one; take a lock yourself or redesign.

## Interview questions

````qa
Q: How does ConcurrentHashMap achieve thread safety without locking the entire map?
A: In Java 8+, an empty bucket is filled with a CAS and a non-empty bucket is guarded by `synchronized` on its head node, so writers to different buckets run in parallel. Reads are lock-free because node fields are volatile. Size is tracked with striped counters, and resizing is cooperative.

Q: How was ConcurrentHashMap different in Java 7?
A: It split the table into 16 (by default) `Segment`s, each a `ReentrantLock` protecting its own sub-table. Concurrency was limited by the segment count. Java 8 removed segments and locks per bucket instead.

Q: Why doesn't ConcurrentHashMap allow null keys or values?
A: To keep `get` unambiguous under concurrency. If it returns null you must know the key is absent. With null values allowed you would need `containsKey` afterwards, and the map could change between the two calls.

Q: Is `if (!map.containsKey(k)) map.put(k, v)` safe on a ConcurrentHashMap?
A: No. Both calls are atomic but the sequence is a check-then-act race. Use `putIfAbsent`, `computeIfAbsent` or `merge`.

Q: What are the rules for the function passed to computeIfAbsent?
A: Keep it short, side-effect free and never modify the same map inside it. It runs under a bucket lock, so a slow or recursive function blocks other writers and can throw `IllegalStateException` or hang.

Q: Explain fail-fast vs fail-safe iterators.
A: Fail-fast iterators (ArrayList, HashMap) compare a saved `expectedModCount` with the collection's `modCount` in `next()` and throw `ConcurrentModificationException` on mismatch, on a best-effort basis. "Fail-safe" iterators do not throw: `CopyOnWriteArrayList` iterates a snapshot copy, while `ConcurrentHashMap` iterators are weakly consistent and may reflect later changes. The term "fail-safe" is informal.

Q: How do you remove elements while iterating?
A: Use `Iterator.remove()`, `Collection.removeIf(predicate)`, or collect then `removeAll`. Calling `list.remove` inside a for-each loop throws `ConcurrentModificationException` (except in the second-to-last-element quirk).

Q: When is CopyOnWriteArrayList a bad choice?
A: When writes are frequent or the list is large, because every `add`/`remove` copies the entire array, costing O(n) time and creating garbage.

Q: Does ConcurrentHashMap.size() return an exact value?
A: Only when no updates run concurrently. It sums striped counter cells, so under concurrent updates it is an estimate. `mappingCount()` is the recommended `long` variant.

Q: HashMap vs Hashtable vs synchronizedMap vs ConcurrentHashMap?
A: HashMap: fast, not thread-safe. Hashtable and `synchronizedMap`: thread-safe with one lock for everything, plus iteration still needs manual synchronization. ConcurrentHashMap: per-bucket locking, lock-free reads, atomic compound operations, weakly consistent iterators.
````

## Knowledge check

````quiz
Q: What does `map.put(k, map.get(k) + 1)` do on a `ConcurrentHashMap` shared by many threads?
- It is atomic because CHM is thread-safe
+ It can lose updates because get and put are two separate atomic operations
- It deadlocks
- It throws `ConcurrentModificationException`
E: CHM makes each method atomic, not sequences. Use `merge(k, 1, Integer::sum)`.

Q: Which iterator never throws `ConcurrentModificationException` and always iterates over the state at the time it was created?
- `HashMap` keySet iterator
- `ConcurrentHashMap` iterator
+ `CopyOnWriteArrayList` iterator
- `ArrayList` iterator
E: COWAL iterators work on an immutable snapshot of the array. CHM iterators are weakly consistent, so they may show later changes.

Q: In Java 8+, what guards a non-empty bucket in `ConcurrentHashMap` during `put`?
- A `ReentrantLock` per Segment
+ `synchronized` on the first node of that bucket
- A global read-write lock
- Nothing, it is lock-free
E: Empty buckets use CAS; occupied ones use `synchronized` on the head node.
````

## Quick revision

- CHM: CAS for empty bucket, `synchronized` on head node otherwise, lock-free reads, striped size counters, no nulls.
- Atomic methods yes, check-then-act no. Use `merge`, `compute`, `putIfAbsent`.
- Fail-fast = `modCount` check, best effort. COWAL = snapshot. CHM = weakly consistent.
- **Trap:** removing the second-to-last element inside for-each does not throw but is still a bug.
