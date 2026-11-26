---
id: functional-interfaces
title: Functional interfaces, lambdas and method references
subject: java
group: functional
order: 1
level: Core
frequency: high
tags: lambda, functional interface, comparator, method reference, invokedynamic, effectively final, function, predicate, supplier
summary: Why a functional interface has exactly one abstract method, why Comparator still qualifies with two, how lambdas compile (invokedynamic, not inner classes), and the four kinds of method reference.
---

## What it is and why it exists

A **functional interface** is an interface with exactly **one abstract method** (a SAM, single abstract method). A **lambda** is a compact way to supply that one method's body: `(a, b) -> a + b`.

Why one? A lambda has **no name**. The compiler must decide which method your lambda implements, and it does so from the *target type* (the interface the lambda is assigned to). With one abstract method there is nothing to choose. Two abstract methods would make the target ambiguous, so the lambda would not compile.

What does *not* count toward the "one":

- `default` and `static` methods (they have bodies).
- Public methods that match those of `java.lang.Object` (such as `equals`).

That last rule answers a classic question. **`Comparator` is a functional interface** even though it declares `compare(T, T)` *and* `boolean equals(Object)`. The `equals` redeclaration matches `Object.equals`, so it is not counted (JLS 9.8). Everything else on `Comparator` (`reversed`, `thenComparing`, `comparing`) is default or static.

`@FunctionalInterface` is optional documentation that makes the compiler **reject** a second abstract method later, protecting every lambda that uses it.

## The standard toolbox

| Interface | Method | Use |
| --- | --- | --- |
| `Function<T,R>` | `R apply(T)` | transform |
| `BiFunction<T,U,R>` | `R apply(T,U)` | transform two inputs |
| `Predicate<T>` | `boolean test(T)` | filter / condition |
| `Consumer<T>` | `void accept(T)` | side effect |
| `Supplier<T>` | `T get()` | lazy or factory value |
| `UnaryOperator<T>` / `BinaryOperator<T>` | `T apply(T)` / `T apply(T,T)` | same-type transform / reduce |
| `IntPredicate`, `ToIntFunction`, `IntFunction` ... | primitive versions | **avoid boxing** in hot paths |

Composition is built in: `f.andThen(g)` is `g(f(x))`, `f.compose(g)` is `f(g(x))`, and `Predicate` offers `and`, `or`, `negate`.

## Internal working: lambdas are not anonymous classes

```mermaid
flowchart LR
  S["Source: x -> x * 2"] --> C["javac: synthetic private method<br/>lambda$main$0(x)"]
  C --> I["invokedynamic call site"]
  I --> B["first execution:<br/>LambdaMetafactory bootstrap"]
  B --> G["JVM generates a hidden class<br/>implementing Function"]
  G --> U["call site linked once,<br/>then runs like a normal call"]
```

- `javac` turns the lambda body into a private synthetic method and emits an **`invokedynamic`** instruction. No `Foo$1.class` file exists for it.
- At the first call, `LambdaMetafactory` spins up a hidden class implementing the interface. Later calls reuse the linked call site.
- A **non-capturing** lambda (uses no outer variables) is typically a single cached instance. A **capturing** lambda allocates a new object per evaluation to hold the captured values.
- `this` inside a lambda is the **enclosing** instance. Inside an anonymous class, `this` is the anonymous object. This is a common trick question.
- Captured local variables must be **effectively final** because the lambda copies their values; locals live on a stack frame that may be gone when the lambda runs later.

## Method references: four kinds

| Kind | Syntax | Equivalent lambda |
| --- | --- | --- |
| Static | `Integer::parseInt` | `s -> Integer.parseInt(s)` |
| Bound instance | `System.out::println` | `x -> System.out.println(x)` (receiver fixed when created) |
| Unbound instance | `String::length` | `s -> s.length()` (receiver is the first argument) |
| Constructor | `ArrayList::new` | `() -> new ArrayList<>()` |

> [!NOTE]
> With `System.out::println` the expression `System.out` is evaluated **once**, when the reference is created. With `x -> System.out.println(x)` it is read each time the lambda runs. They behave the same unless `System.out` is reassigned in between.

## Code you can run

```java title="LambdaDemo.java" run
import java.util.*;
import java.util.function.*;

public class LambdaDemo {
    @FunctionalInterface
    interface TriFunction<A, B, C, R> {
        R apply(A a, B b, C c);
        default TriFunction<A, B, C, String> describe() { return (a, b, c) -> "result=" + apply(a, b, c); }
    }

    String name = "outer";

    Runnable lambda() { return () -> System.out.println("lambda this.name=" + this.name); }

    Runnable anonymous() {
        return new Runnable() {
            String name = "inner";
            @Override public void run() { System.out.println("anon this.name=" + this.name); }
        };
    }

    public static void main(String[] args) {
        Function<Integer, Integer> times2 = x -> x * 2, plus3 = x -> x + 3;
        System.out.println(times2.andThen(plus3).apply(5) + " " + times2.compose(plus3).apply(5));

        Predicate<String> empty = String::isEmpty;
        System.out.println(empty.negate().test("x"));

        BiFunction<String, Integer, Character> charAt = String::charAt;     // unbound instance method
        System.out.println(charAt.apply("hello", 1));

        Supplier<List<String>> factory = ArrayList::new;                    // constructor reference
        List<String> list = factory.get();
        list.add("a");
        System.out.println(list);

        TriFunction<Integer, Integer, Integer, Integer> sum3 = (a, b, c) -> a + b + c;
        System.out.println(sum3.describe().apply(1, 2, 3));

        LambdaDemo d = new LambdaDemo();
        d.lambda().run();
        d.anonymous().run();
    }
}
```

```output
13 16
true
e
[a]
result=6
lambda this.name=outer
anon this.name=inner
```

## Real-world usage and pitfalls

- **Strategy without classes:** pass behaviour as a parameter (`validator`, `retryPolicy`, `Comparator`), the lightweight form of the Strategy pattern.
- **Checked exceptions:** the standard interfaces do not declare them, so a lambda cannot throw `IOException` directly. Wrap it, or define your own `ThrowingFunction` and adapt it.
- **Keep lambdas short.** If it needs more than a few lines, extract a named method and use a method reference, which is easier to test and debug (stack traces show `lambda$foo$0`).
- **Capturing mutable state** (for example a counter array inside `forEach`) is a bug magnet, especially with parallel streams.

## Interview questions

````qa
Q: Why do functional interfaces have only one abstract method?
A: A lambda is anonymous, so the compiler has to infer which method it implements from the target type. One abstract method makes that unambiguous. With two there would be no way to tell which one the lambda body belongs to, so a lambda could not be written. Default and static methods do not count because they already have bodies.

Q: Comparator has `compare` and `equals`. Why is it still a functional interface?
A: `equals(Object)` is declared in `Comparator` but it matches a public method of `Object`, and the language rules exclude such methods from the abstract-method count. So `Comparator` has exactly one countable abstract method, `compare`.

Q: How is a lambda different from an anonymous inner class?
A: Compilation: a lambda becomes a private synthetic method plus an `invokedynamic` call site linked at runtime by `LambdaMetafactory`, with no extra `.class` file, whereas an anonymous class compiles to its own class file. Semantics: `this` in a lambda is the enclosing instance, and a lambda cannot declare fields or shadow locals. Non-capturing lambdas are cached; capturing ones allocate.

Q: Why must variables used in a lambda be effectively final?
A: The lambda captures a copy of the value, and the local variable may no longer exist when the lambda runs (even on another thread). Allowing mutation would make the copy and the original diverge, so the language forbids it. Use an array, an `AtomicInteger`, or restructure the code.

Q: What are the four kinds of method references?
A: Static (`Integer::parseInt`), bound instance (`System.out::println`, receiver captured), unbound instance (`String::length`, receiver supplied as first argument), and constructor (`ArrayList::new`).

Q: Difference between `System.out.println` as a lambda and `System.out::println`?
A: Both print, but the method reference evaluates `System.out` once at creation (bound receiver) while the lambda reads it on every call. Method references also read better and avoid an extra synthetic method in many cases.

Q: Difference between `andThen` and `compose`?
A: `f.andThen(g)` runs f then g: `g(f(x))`. `f.compose(g)` runs g then f: `f(g(x))`.

Q: Can a functional interface extend another interface?
A: Yes, as long as the total number of abstract methods stays one, for example by inheriting the single abstract method or by re-declaring it.

Q: Why use `IntPredicate` or `ToIntFunction` instead of `Predicate<Integer>`?
A: To avoid boxing and unboxing of `int` values, which allocates objects and adds GC pressure in tight loops.

Q: How do you throw a checked exception from a lambda?
A: The standard functional interfaces declare no checked exceptions. Wrap the call in a try/catch and rethrow an unchecked exception, or define your own functional interface whose method `throws Exception` and write a small adapter.
````

## Knowledge check

````quiz
Q: Which of these is a valid functional interface?

```java
interface A { void run(); void stop(); }
interface B { void run(); default void stop() {} }
interface C { }
```
- A
+ B
- C
- All of them
E: B has exactly one abstract method; `stop` is a default method. A has two abstract methods, and C has none.

Q: Inside a lambda defined in an instance method, what does `this` refer to?
+ The enclosing class instance
- The lambda object itself
- The functional interface
- A hidden anonymous class instance
E: Lambdas do not introduce a new `this` scope.

Q: What does `Function<Integer,Integer> f = x -> x * 2; g = x -> x + 3; f.compose(g).apply(5)` return?
- 13
+ 16
- 10
- 8
E: `compose` applies `g` first: `g(5) = 8`, then `f(8) = 16`. `andThen` would give 13.
````

## Quick revision

- One abstract method. Default, static and `Object` methods do not count. That is why `Comparator` qualifies.
- Lambdas = synthetic method + `invokedynamic` + `LambdaMetafactory`. `this` is the enclosing instance.
- Captured locals are effectively final. Capturing lambdas allocate.
- Method refs: static, bound, unbound, constructor. Prefer primitive specialisations in hot paths.
- **Trap:** "a lambda is just syntactic sugar for an anonymous class" is wrong at both compile and runtime level.
