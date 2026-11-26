---
id: streams-internals
title: Streams: pipeline, laziness, collectors and parallel streams
subject: java
group: functional
order: 2
level: Core
frequency: high
tags: stream, lazy, terminal operation, intermediate operation, collectors, joining, counting, parallel stream, flatmap, optional
summary: What a stream pipeline really is, why nothing runs without a terminal operation, how elements flow one at a time, how Collectors.joining and counting work, and when parallel streams hurt.
---

## What it is and why it exists

A `Stream<T>` is **not a collection**. It stores nothing. It is a *description of a computation* over a source (collection, array, generator, file lines) built from a chain of operations. The point is declarative, composable data processing without hand-written loops and temporary lists.

- **Source:** `list.stream()`, `Stream.of(...)`, `IntStream.range(...)`
- **Intermediate operations** (return a stream, lazy): `filter`, `map`, `flatMap`, `sorted`, `distinct`, `limit`, `skip`, `peek`
- **Terminal operations** (trigger execution, return a value or nothing): `collect`, `forEach`, `reduce`, `count`, `findFirst`, `anyMatch`, `toList`

A stream is **single use**. A second terminal operation on the same stream throws `IllegalStateException: stream has already been operated upon or closed`.

## Internal working

```mermaid
flowchart LR
  SRC["Source<br/>spliterator"] --> F["filter stage"] --> M["map stage"] --> T["terminal: findFirst"]
  subgraph build["Build time: no data moves"]
    direction LR
    SRC
    F
    M
  end
  T -. "evaluate(): wrap stages into a Sink chain" .-> RUN["Run time: each element is pushed<br/>through filter then map, one at a time"]
```

1. **Building:** every intermediate call creates a new pipeline *stage* object that links to the previous stage (a linked list of stages). No element is touched.
2. **Executing:** the terminal operation calls `evaluate()`. The framework walks the stages backwards and wraps them into a chain of `Sink` objects (`filter`'s sink calls `map`'s sink, which calls the terminal sink).
3. The source `Spliterator` then **pushes elements one by one** through the whole chain (`forEachRemaining`). This "vertical" processing is *loop fusion*: one pass over the data, no intermediate collections.
4. **Short-circuiting** operations (`findFirst`, `anyMatch`, `limit`) use `tryAdvance` and stop pulling as soon as the answer is known.
5. **Stateful operations** (`sorted`, `distinct`) must see all upstream elements before emitting anything, so they act as a barrier and buffer.

```java title="LazyDemo.java" run
import java.util.stream.Stream;

public class LazyDemo {
    public static void main(String[] args) {
        Stream<String> pipeline = Stream.of("a", "bb", "ccc", "dd")
            .filter(s -> { System.out.println("filter " + s); return s.length() > 1; })
            .map(s -> { System.out.println("map " + s); return s.toUpperCase(); });
        System.out.println("pipeline built, nothing printed yet");

        System.out.println(pipeline.findFirst());      // terminal op: now it runs, and stops early
    }
}
```

```output
pipeline built, nothing printed yet
filter a
filter bb
map bb
Optional[BB]
```

Notice `ccc` and `dd` are never inspected (short-circuit) and the order is **element by element** (`filter a`, `filter bb`, `map bb`), not "all filters, then all maps".

> [!TRAP]
> A stream with no terminal operation does **nothing**, including `peek` and any side effects in `map`. This is the classic "why is my stream not running" bug.

## map vs flatMap

`map` transforms each element **1 to 1**. `flatMap` transforms each element to a *stream* and flattens: 1 to 0..n. Use it for lists of lists, splitting lines into words, or `Optional<Optional<T>>`.

## Collectors: how they work

A `Collector<T,A,R>` is four functions: **supplier** (create a container), **accumulator** (add an element), **combiner** (merge two containers, used in parallel) and **finisher** (convert to the result).

- `Collectors.joining(delim)` uses a `StringBuilder` (a `StringJoiner` when you pass delimiter, prefix and suffix). Accumulate appends, the combiner merges builders, the finisher calls `toString()`.
- `Collectors.counting()` is `summingLong(e -> 1L)`: it keeps a `long[1]` accumulator and returns a **`Long`**, not an `int`.
- `groupingBy(f)` builds a `HashMap<K, List<T>>` (change with a map supplier and downstream collector). `partitioningBy(p)` **always** has both `true` and `false` keys.
- `toMap(k, v)` throws `IllegalStateException` on duplicate keys unless you pass a merge function, and throws `NullPointerException` for null values.

```java title="CollectorsDemo.java" run
import java.util.*;
import java.util.stream.Collectors;

public class CollectorsDemo {
    public static void main(String[] args) {
        List<String> words = List.of("apple", "avocado", "banana", "blueberry", "cherry", "Apricot");

        System.out.println(words.stream().collect(Collectors.joining(", ", "[", "]")));
        System.out.println(words.stream().collect(Collectors.counting()));

        Map<Character, List<String>> byFirst = words.stream().collect(Collectors.groupingBy(
            w -> Character.toLowerCase(w.charAt(0)), TreeMap::new, Collectors.toList()));
        System.out.println(byFirst);

        System.out.println(words.stream().collect(Collectors.partitioningBy(w -> w.toLowerCase().startsWith("a"))));

        try {
            words.stream().collect(Collectors.toMap(w -> w.charAt(0), w -> w));
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
        }
    }
}
```

```output
[apple, avocado, banana, blueberry, cherry, Apricot]
6
{a=[apple, avocado, Apricot], b=[banana, blueberry], c=[cherry]}
{false=[banana, blueberry, cherry], true=[apple, avocado, Apricot]}
Duplicate key a (attempted merging values apple and avocado)
```

## Parallel streams: what they do and when they hurt

`parallelStream()` splits the source with the `Spliterator` and runs chunks on the **common `ForkJoinPool`** (parallelism about `cores - 1`), then merges results with the collector's combiner.

Use it only when **all** are true: a large data set, CPU-bound work per element, a source that splits well (`ArrayList`, arrays, `IntStream.range`; **not** `LinkedList` or `Stream.iterate`), and stateless, side-effect-free, non-blocking operations.

Why it breaks at scale:

- **Blocking I/O inside** the pipeline occupies the shared common pool, starving every other parallel stream and default `CompletableFuture` task in the JVM.
- **Shared mutable state** (adding to an `ArrayList` from `forEach`) is a data race.
- **Small data or cheap work:** splitting and merging overhead exceeds the gain.
- **Ordered operations** (`forEachOrdered`, `sorted`, `limit` on ordered streams) force coordination and lose speedup.
- It is **not** a way to scale a service: concurrent requests already use all cores.

## Real-world usage

- Reports and aggregations over in-memory lists (grouping, summing, top N).
- Mapping entities to DTOs: `list.stream().map(mapper::toDto).toList()` (`Stream.toList()` is unmodifiable, Java 16+; `Collectors.toList()` makes no such promise).
- Avoid streams for simple loops with early exits and checked exceptions, where a plain loop is clearer.

## Interview questions

````qa
Q: What are streams and how are they different from collections?
A: A collection stores elements; a stream is a lazy, single-use pipeline that describes computation over a source and stores nothing. Collections are about data, streams are about operations on data. A stream cannot be reused and does not modify its source.

Q: Intermediate vs terminal operations?
A: Intermediate operations (`filter`, `map`, `sorted`) return a new stream and are lazy: they only add a stage. A terminal operation (`collect`, `forEach`, `count`, `findFirst`) triggers the pipeline and produces the result or side effect. Without a terminal operation nothing executes.

Q: Explain the internal working of streams.
A: Each intermediate call creates a pipeline stage linked to the previous one. When a terminal operation runs, the framework wraps the stages into a chain of Sinks and the source Spliterator pushes elements through the entire chain one at a time (loop fusion). Short-circuit operations stop pulling early; stateful ones like `sorted` buffer all elements first.

Q: Why does a stream do nothing if I forget the terminal operation?
A: Because intermediate operations only build the pipeline description. Execution is triggered by the terminal operation, so side effects in `peek` or `map` never run.

Q: map vs flatMap?
A: `map` is a one-to-one transformation. `flatMap` maps each element to a stream and flattens the results, so it can turn one element into zero or many, for example `lines.flatMap(l -> Arrays.stream(l.split(" ")))`.

Q: How does Collectors.joining work internally?
A: It is a Collector whose supplier creates a `StringBuilder` (or `StringJoiner` when delimiter, prefix and suffix are used), accumulator appends each element and the delimiter, combiner merges two builders, and finisher returns the string.

Q: How does Collectors.counting work and what does it return?
A: It reduces each element to `1L` and sums them (it is `summingLong(e -> 1L)`), using a `long[1]` accumulator. It returns a `Long`.

Q: What is the use of parallel streams and when should you avoid them?
A: They split the source and process chunks on the common ForkJoinPool to use multiple cores for CPU-bound work on large, well-splittable data. Avoid them for blocking I/O, small data, poorly splittable sources, ordered operations or shared mutable state, and be aware that the common pool is shared JVM-wide.

Q: How do you get a stream's elements into a map without duplicate-key failures?
A: Use `Collectors.toMap(keyFn, valueFn, mergeFn)` to say how to combine values for the same key, or use `groupingBy` when many values per key are expected.

Q: Can you reuse a stream?
A: No. After a terminal operation it is consumed and a second use throws `IllegalStateException`. Create a new stream from the source or use a `Supplier<Stream<T>>`.

Q: What is the difference between `Stream.toList()` and `Collectors.toList()`?
A: `Stream.toList()` (Java 16) returns an unmodifiable list and allows null elements. `Collectors.toList()` returns a mutable `ArrayList` in practice but with no guarantee on type, mutability or thread safety.

Q: Is `forEach` on a parallel stream ordered?
A: No. `forEach` may process elements in any order and on multiple threads; use `forEachOrdered` if order matters, at some cost to parallelism.
````

## Knowledge check

````quiz
Q: What does this print?

```java
Stream.of(1, 2, 3).peek(x -> System.out.println("saw " + x)).map(x -> x * 2);
```
- saw 1, saw 2, saw 3
- Nothing, because it throws an exception
+ Nothing
- It prints saw 1 only
E: There is no terminal operation, so the pipeline never runs.

Q: In `Stream.of("a","bb","ccc").filter(..).map(..).findFirst()`, the element processing order is:
- All filters first, then all maps
+ Element by element through filter then map, stopping once the first match is found
- Maps first, then filters
- Unspecified, it is random
E: Elements are pushed through the fused Sink chain one at a time, and `findFirst` short-circuits.

Q: Which is a bad idea inside a parallel stream?
- A pure `map` with a CPU-bound function
+ A blocking HTTP call per element
- `IntStream.range(0, 1_000_000)` as the source
- `reduce` with an associative function
E: Blocking calls occupy the shared common ForkJoinPool and starve other work.
````

## Quick revision

- Streams are lazy, single-use pipelines; nothing runs without a terminal operation.
- Stages build a chain of Sinks; elements flow one at a time; `sorted`/`distinct` buffer; `findFirst`/`limit` short-circuit.
- Collector = supplier, accumulator, combiner, finisher. `counting()` returns `Long`; `toMap` needs a merge function for duplicates.
- Parallel: ForkJoin common pool, CPU-bound, big, splittable, stateless. Never for blocking I/O.
- **Trap:** peek/map side effects are not guaranteed to run, and parallel + shared mutable list is a race.
