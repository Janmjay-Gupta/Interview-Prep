---
id: java-8-features
title: Java 8 features that interviews still ask about
subject: java
group: modern
order: 0
level: Core
frequency: high
tags: java 8, lambda, stream, optional, default methods, static interface methods, java.time, completablefuture, method reference, permgen, metaspace
summary: The Java 8 feature set with the reasons behind each, the default-method diamond rule, why java.time replaced Date, and the other changes (Metaspace, HashMap) that come up as follow-ups.
---

## What it is and why it exists

Java 8 (March 2014) is the release that made Java functional and is still the baseline for most interview questions. Its theme: **express behaviour as data** (lambdas), **process collections declaratively** (streams), and **make absence explicit** (Optional). Interviewers then ask "what problem did each solve?"

| Feature | Problem it solves | Covered in depth |
| --- | --- | --- |
| Lambdas and functional interfaces | Verbose anonymous classes for passing behaviour | [Functional interfaces](/topic/functional-interfaces) |
| Method references | Even shorter lambdas for existing methods | same |
| Stream API | Loops with temporary lists; no easy parallelism | [Streams](/topic/streams-internals) |
| `Optional` | `NullPointerException` from "maybe absent" return values | [Modern Java](/topic/modern-java-features) |
| Default and static interface methods | Evolving interfaces without breaking implementers | below |
| `java.time` | Broken, mutable `Date`, `Calendar`, `SimpleDateFormat` | below |
| `CompletableFuture` | Blocking `Future`; no composition | [Executors](/topic/executors-completablefuture) |
| `Map.merge/compute/getOrDefault`, `forEach` | Boilerplate check-then-put | [HashMap](/topic/hashmap-internals) |
| Metaspace replaces PermGen | `OutOfMemoryError: PermGen space` | [JVM memory](/topic/jvm-memory-gc) |
| HashMap tree bins | Collision DoS and O(n) buckets | [HashMap](/topic/hashmap-internals) |

## Default and static interface methods

Before Java 8, adding a method to an interface broke every implementer. A **default method** supplies a body, so `List.sort()` and `Collection.stream()` could be added without touching every list class. **Static interface methods** put helpers next to the interface (`Comparator.comparing`).

**The diamond rule** (a favourite follow-up): if a class inherits the same default method from two interfaces, the compiler forces you to resolve it. The rules, in order:

1. A method declared in the **class** (or a superclass) wins over any default.
2. Otherwise the **more specific** interface wins (a sub-interface overriding the default).
3. Otherwise the class **must override** and may choose with `InterfaceName.super.method()`.

## java.time

`Date` is mutable and has confusing months (0-based) and no time zones; `SimpleDateFormat` is **not thread-safe**. `java.time` (`LocalDate`, `LocalDateTime`, `ZonedDateTime`, `Instant`, `Duration`, `Period`, `DateTimeFormatter`) is **immutable and thread-safe**; every operation returns a new object.

```java title="Java8Demo.java" run
import java.time.Duration;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

public class Java8Demo {
    interface Walker  { default String move() { return "walk"; } }
    interface Swimmer { default String move() { return "swim"; } }

    // Two interfaces provide the same default method: the class MUST resolve the conflict
    static class Duck implements Walker, Swimmer {
        @Override public String move() { return Walker.super.move() + "+" + Swimmer.super.move(); }
    }

    interface Greeter {
        String name();
        default String greet() { return "Hello " + name(); }          // default method: behaviour in an interface
        static Greeter of(String n) { return () -> n; }               // static interface method + lambda
    }

    public static void main(String[] args) {
        System.out.println(new Duck().move());
        System.out.println(Greeter.of("Asha").greet());
        System.out.println(LocalDate.of(2024, 1, 31).plusMonths(1));  // java.time is immutable and clamps to a valid day
        System.out.println(Duration.ofMinutes(135));
        System.out.println(Optional.of("x").map(String::toUpperCase).orElse("none"));
        Map<String, Integer> counts = new TreeMap<>();
        for (String w : "a b a c a b".split(" ")) counts.merge(w, 1, Integer::sum);
        System.out.println(counts);
    }
}
```

```output
walk+swim
Hello Asha
2024-02-29
PT2H15M
X
{a=3, b=2, c=1}
```

Notice `2024-01-31` plus one month gives `2024-02-29`: the library clamps to the last valid day instead of overflowing into March.

## Other points that come up

- **Streams are lazy and single-use**; `forEach` on a stream is not the same as the collection `forEach`.
- **Effectively final** captured variables, and `this` inside a lambda.
- **`Collectors`** (`groupingBy`, `partitioningBy`, `joining`, `toMap`) and `Optional` chaining.
- **Repeatable annotations**, `Base64`, parallel array sort (`Arrays.parallelSort`) are minor, but are fair "what else" answers.
- **Nashorn** (the JavaScript engine) arrived in 8 and was later removed.

## Interview questions

````qa
Q: What are the main features of Java 8?
A: Lambda expressions and functional interfaces, method references, the Stream API, Optional, default and static methods in interfaces, the new java.time date and time API, CompletableFuture, and smaller improvements such as `Map.merge`, `forEach` and Base64. Internally it also replaced PermGen with Metaspace and added tree bins to HashMap.

Q: Why were default methods introduced?
A: To evolve interfaces without breaking existing implementations. Without them, adding `stream()` to `Collection` or `sort()` to `List` would have broken every third-party implementation.

Q: What happens if a class implements two interfaces with the same default method?
A: The code does not compile until the class overrides the method. Inside it you can pick one with `A.super.method()`. A method declared in the class always wins, and a more specific interface wins over a less specific one.

Q: Interface with default methods vs abstract class?
A: Interfaces cannot hold instance state (fields) or constructors and a class can implement many, while an abstract class can hold state and constructors but a class extends only one. Use an abstract class for shared state and partial implementation, an interface for a capability or contract.

Q: Why is java.time better than java.util.Date and Calendar?
A: It is immutable and thread-safe, has clear types (date, time, instant, zone, duration), sane month numbering, time zone support and thread-safe formatting with `DateTimeFormatter`. `SimpleDateFormat` is not thread-safe.

Q: What is Optional and when should you not use it?
A: A container for a value that may be absent, used as a return type to force callers to handle absence. Do not use it for fields, method parameters or collection elements, and avoid `get()` without a check.

Q: What changed in HashMap in Java 8?
A: Bins with many collisions convert from linked lists to red-black trees (when the table is large enough), new nodes are appended at the tail, and resizing keeps node order, which removed the Java 7 concurrent-resize infinite loop.

Q: What replaced PermGen?
A: Metaspace, which lives in native memory and grows dynamically, so class metadata no longer fills a fixed heap region (though it can still be limited and exhausted).
````

## Knowledge check

````quiz
Q: Class `C` implements interfaces `A` and `B`, both with `default void hi()`. What must `C` do?
- Nothing, `A` wins because it is listed first
+ Override `hi()` (optionally calling `A.super.hi()`)
- Declare itself abstract only
- Use `@Override` on `A`'s method
E: Ambiguous defaults must be resolved explicitly by the class.

Q: Which is thread-safe?
- `SimpleDateFormat`
- `java.util.Date`
+ `java.time.LocalDate`
- `Calendar`
E: `java.time` types are immutable.

Q: What does `LocalDate.of(2024,1,31).plusMonths(1)` return?
- 2024-03-02
+ 2024-02-29
- It throws an exception
- 2024-02-31
E: The result is adjusted to the last valid day of the month.
````

## Quick revision

- Lambdas, streams, Optional, default/static interface methods, `java.time`, CompletableFuture; Metaspace; HashMap trees.
- Default-method conflicts: class wins, then most specific interface, else override with `X.super.m()`.
- `java.time` is immutable and thread-safe.
- **Trap:** "default methods make interfaces the same as abstract classes". They still cannot hold state.
