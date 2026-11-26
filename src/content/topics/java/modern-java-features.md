---
id: modern-java-features
title: Modern Java: records, sealed classes, Optional, pattern matching (Java 9 to 21)
subject: java
group: modern
order: 1
level: Core
frequency: high
tags: records, sealed classes, optional, pattern matching, switch expressions, text blocks, var, java 17, java 21, java versions
summary: Which features arrived in which version, what records and sealed classes are for (and why records are not JPA entities), and how to use Optional without misusing it.
---

## What it is and why it exists

Interviews ask "which Java versions have you used and which features?" and then probe *why* a feature exists. LTS releases matter in industry: **8, 11, 17, 21** and **25** (September 2025). Know the headline features per version and be ready to explain the problem each solves.

| Version | Features worth naming |
| --- | --- |
| **8** | lambdas, streams, `Optional`, default/static interface methods, `java.time` |
| **9** | modules, `List.of/Set.of/Map.of`, `Optional.or/ifPresentOrElse`, `takeWhile/dropWhile`, private interface methods |
| **10** | `var` (local variable type inference) |
| **11 (LTS)** | `String.isBlank/strip/lines/repeat`, standard `HttpClient`, `Files.readString`, `var` in lambdas |
| **14 to 15** | switch expressions (14), text blocks (15) |
| **16** | **records**, pattern matching for `instanceof`, `Stream.toList()` |
| **17 (LTS)** | **sealed classes**, strong encapsulation of JDK internals |
| **21 (LTS)** | **virtual threads**, pattern matching for `switch`, record patterns, sequenced collections |

Verify details for 22 to 25 against the OpenJDK release notes before an interview; this page covers the commonly asked set.

## Records

A `record` is a **transparent, shallowly immutable data carrier**: the compiler generates private final fields, a canonical constructor, accessors (`name()`, not `getName()`), `equals`, `hashCode` and `toString`.

```java
record Customer(String name, String email) {
    Customer {                                   // compact canonical constructor: validate here
        if (email == null || !email.contains("@")) throw new IllegalArgumentException("bad email");
    }
}
```

- Records are implicitly `final`, cannot extend a class (they extend `java.lang.Record`) but **can implement interfaces** and have static members and extra methods.
- "Immutable" is **shallow**: a record holding a `List` still exposes a mutable list unless you copy it with `List.copyOf` in the constructor.

> [!TRAP]
> **Can records be JPA entities? No.** JPA/Hibernate needs a no-argument constructor, non-final fields (so it can set them) and a non-final class (so it can create lazy-loading proxies). Records are final with final fields. Use records for **DTOs, query projections and API responses**. (Hibernate 6.2+ can use records as `@Embeddable` values.)

## Sealed classes and interfaces

`sealed` **restricts which classes can extend or implement a type**, giving you a closed, known set of subtypes.

```java
sealed interface Shape permits Circle, Rectangle {}
record Circle(double r) implements Shape {}
record Rectangle(double w, double h) implements Shape {}
```

Every permitted subclass must declare its own status: **`final`** (no further extension), **`sealed`** (continues to restrict) or **`non-sealed`** (reopens extension). That is the answer to "why must a permitted class be final?": the compiler needs the hierarchy to stay *explicitly closed or explicitly open* at every level. The payoff is **exhaustive `switch`**: with all permitted types covered, no `default` is needed, and adding a new subtype turns every incomplete `switch` into a compile error, which is far better than a silent runtime bug.

## Optional: what it is for

`Optional<T>` is a **return type** that makes "might be absent" explicit, replacing null-returning methods.

- Good: `repo.findById(id).map(User::name).orElse("unknown")`, `ifPresentOrElse`, `orElseThrow`.
- **Avoid:** as a field, method parameter or collection element (it adds an allocation and is not `Serializable`); `Optional.get()` without checking (it throws `NoSuchElementException`, same problem as null); `orElse(expensiveCall())` (**always evaluates**, use `orElseGet(supplier)`); `if (opt.isPresent()) opt.get()` (use `map`/`ifPresent`).

## Code you can run

```java title="ModernJavaDemo.java" run
import java.util.List;
import java.util.Optional;
import java.util.function.Predicate;

public class ModernJavaDemo {
    sealed interface Shape permits Circle, Rect, Square {}
    record Circle(double r) implements Shape {}
    record Rect(double w, double h) implements Shape {}
    record Square(double side) implements Shape {}

    static double area(Shape s) {
        return switch (s) {                                    // exhaustive: no default needed
            case Circle c -> Math.PI * c.r() * c.r();
            case Rect(double w, double h) -> w * h;            // record pattern (Java 21)
            case Square sq -> sq.side() * sq.side();
        };
    }

    record Range(int lo, int hi) {
        Range {                                                // compact constructor
            if (lo > hi) throw new IllegalArgumentException("lo > hi");
        }
    }

    public static void main(String[] args) {
        var shapes = List.of(new Circle(1), new Rect(2, 3), new Square(4));
        for (var s : shapes) System.out.printf("%s -> %.2f%n", s, area(s));

        try { new Range(5, 1); } catch (IllegalArgumentException e) { System.out.println("compact constructor: " + e.getMessage()); }

        Optional<String> name = Optional.of("  Asha ").map(String::strip).filter(Predicate.not(String::isBlank));
        System.out.println(name.orElse("anonymous"));

        Object o = 42;
        if (o instanceof Integer i && i > 40) System.out.println("pattern match: " + (i + 1));

        String json = """
            {"name":"Asha"}
            """;
        System.out.print(json);
    }
}
```

```output
Circle[r=1.0] -> 3.14
Rect[w=2.0, h=3.0] -> 6.00
Square[side=4.0] -> 16.00
compact constructor: lo > hi
Asha
pattern match: 43
{"name":"Asha"}
```

## Real-world usage

- **DTOs and API models:** records with Jackson (2.12+ supports records) and Spring MVC.
- **Domain results:** `sealed interface Result permits Success, Failure` with exhaustive `switch`, instead of exceptions for expected outcomes.
- **Immutable config and events** as records.
- **Migrating versions:** Spring Boot 3 requires Java 17+; Boot 3.2+ supports virtual threads on 21.

## Interview questions

````qa
Q: What Java versions have you used and which features did you use in Java 9+?
A: Frame it by LTS: Java 11 for `var`, `List.of`, `HttpClient`, string helpers (`isBlank`, `strip`); Java 17 for records, sealed classes, text blocks, switch expressions and pattern matching for instanceof; Java 21 for pattern matching in switch, record patterns, sequenced collections and virtual threads. Only claim what you have used, and be ready to give a concrete example for each.

Q: What are records and why were they introduced?
A: Records are concise, shallowly immutable data carriers: the compiler generates the constructor, accessors, `equals`, `hashCode` and `toString`. They remove boilerplate (and bugs in hand-written `equals`/`hashCode`) for DTOs, value objects and map keys.

Q: Can records be used as model entities?
A: Not as JPA entities: JPA needs a no-arg constructor, mutable fields and non-final classes for proxying, and records are final with final fields. They are excellent for DTOs, projections and value objects (and embeddables in newer Hibernate).

Q: What are sealed classes and why must permitted subclasses be final, sealed or non-sealed?
A: Sealed types restrict their direct subtypes with `permits`. Each permitted subclass must state how the hierarchy continues (final: ends, sealed: restricted further, non-sealed: open again) so that the closed set of types is explicit, which lets the compiler check `switch` exhaustiveness.

Q: Why do we need the Optional class?
A: To represent a possibly absent return value in the type system, forcing callers to handle absence instead of risking a `NullPointerException`, and giving fluent operations (`map`, `filter`, `orElseThrow`). It is not meant for fields, parameters or collections.

Q: What is the difference between orElse and orElseGet?
A: `orElse(x)` evaluates its argument eagerly even when the Optional has a value. `orElseGet(supplier)` only calls the supplier when the Optional is empty, so use it for anything expensive or with side effects.

Q: What is a switch expression vs a switch statement?
A: A switch expression yields a value (`var x = switch (...) { case A -> 1; ... }`), uses arrow labels with no fall-through, and must be exhaustive. With sealed types and enums the compiler can verify exhaustiveness without `default`.

Q: What does `var` do?
A: Local variable type inference: the compiler infers the static type from the initialiser. It is still statically typed. It cannot be used for fields, method parameters or without an initialiser.

Q: What are text blocks?
A: Multi-line string literals delimited by `"""` (Java 15) with automatic indentation stripping and no need for escaped quotes or `\n`, useful for JSON, SQL and HTML snippets.
````

## Knowledge check

````quiz
Q: Which statement about records is true?
- They can extend another class
+ They are implicitly final and can implement interfaces
- Their fields can be reassigned through setters
- They are suitable as JPA entities
E: Records extend `java.lang.Record`, are final and have final fields.

Q: What does `Optional.of(null)` do?
- Returns an empty Optional
+ Throws `NullPointerException`
- Returns `Optional[null]`
- Does not compile
E: Use `Optional.ofNullable` when the value can be null.

Q: Why does a `switch` over a sealed interface need no `default` branch?
- The compiler ignores missing cases
+ The set of permitted subtypes is closed, so the compiler can check that all are covered
- `default` is forbidden with sealed types
- It always falls through
E: Exhaustiveness checking relies on the closed hierarchy.
````

## Quick revision

- LTS: 8, 11, 17, 21, 25. Records and pattern `instanceof` (16), sealed (17), virtual threads and switch patterns (21).
- Records: final, shallowly immutable, generated members; DTOs yes, JPA entities no.
- Sealed: `permits` + final/sealed/non-sealed; enables exhaustive switch.
- Optional: return type only; `orElseGet` over `orElse` for expensive defaults.
- **Trap:** a record is only shallowly immutable.
