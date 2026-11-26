---
id: core-java-essentials
title: Core Java essentials: Strings, immutability, exceptions, copying
subject: java
group: oop
order: 1
level: Core
frequency: high
tags: string, string pool, immutability, stringbuilder, exceptions, checked, unchecked, try-with-resources, shallow copy, deep copy, marker interface, classpath, polymorphism
summary: The rapid-fire fundamentals with the follow-ups attached: String pool and immutability, how to build an immutable class, exception handling pitfalls, shallow versus deep copy, marker interfaces and class loading.
---

## Strings: immutability and the pool

A `String` is **immutable**: its contents never change after creation. Methods like `concat` or `toUpperCase` return a **new** string. Reasons for the design:

- **Pooling is safe:** identical literals share one instance in the **string pool**, which saves memory and makes `==` between literals true.
- **Safe as map keys:** `hashCode` is cached after first use and cannot change.
- **Thread-safe and secure:** no one can alter a path or class name after validation.

```java title="EssentialsDemo.java" run
public class EssentialsDemo {
    static class Res implements AutoCloseable {
        final String name;
        Res(String name) { this.name = name; }
        @Override public void close() { throw new IllegalStateException("close " + name); }
    }

    @SuppressWarnings("finally")
    static int finallyReturn() {
        try { return 1; } finally { return 2; }     // finally overrides the try's return
    }

    public static void main(String[] args) {
        String a = new String("Vijai"), b = new String("Vijai"), c = "Vijai", d = "Vijai";
        System.out.println((a == b) + " " + a.equals(b) + " " + (c == d) + " " + (a.intern() == c));

        String s = "x";
        s.concat("y");                                // result discarded: strings are immutable
        System.out.println(s);

        System.out.println(finallyReturn());

        try (Res r = new Res("A")) {
            throw new RuntimeException("body");
        } catch (Exception e) {
            System.out.println(e.getMessage() + " suppressed=" + e.getSuppressed().length + " " + e.getSuppressed()[0].getMessage());
        }
    }
}
```

```output
false true true true
x
2
body suppressed=1 close A
```

- `new String("Vijai")` always creates a new heap object. A literal comes from the pool. `intern()` returns the pooled instance.
- **String vs StringBuilder vs StringBuffer:** `String` immutable; `StringBuilder` mutable, not synchronized, fastest; `StringBuffer` mutable and synchronized (rarely needed). Concatenating in a loop with `+` creates many temporary objects, so use `StringBuilder`. (The compiler optimises a single `a + b + c` expression, not a loop.)

## Building an immutable class

1. Declare the class `final` (so subclasses cannot add mutability).
2. Make all fields `private final`.
3. No setters.
4. **Defensive copies** of mutable inputs in the constructor and of mutable outputs in getters (`List.copyOf`, `new Date(d.getTime())`).
5. Don't let `this` escape from the constructor.

Benefits: automatically thread-safe, safe hash keys, simpler reasoning. Cost: new object per change. `record` makes the shallow version trivial.

## Exceptions

```mermaid
flowchart TD
  T["Throwable"] --> E["Exception"]
  T --> ER["Error<br/>OutOfMemoryError, StackOverflowError"]
  E --> CHK["Checked exceptions<br/>IOException, SQLException<br/>compiler forces handle or declare"]
  E --> RT["RuntimeException (unchecked)<br/>NullPointerException, IllegalArgumentException"]
```

- **Checked** = recoverable conditions the caller should handle (I/O, SQL). **Unchecked** = programming errors or conditions where recovery at that level is unlikely. Modern frameworks (Spring) prefer unchecked so business code isn't polluted with `throws`.
- **try-with-resources** closes `AutoCloseable` resources automatically in reverse order. If both the body and `close()` throw, the body exception wins and the close exception is attached as **suppressed**.
- **Pitfalls:** `return` inside `finally` swallows exceptions and overrides returns; empty `catch` blocks hide failures; `catch (Exception e)` too broadly; logging *and* rethrowing the same exception duplicates logs; losing the cause (always pass it: `new ServiceException("msg", e)`).
- **Rollback in Spring** follows the checked/unchecked rule, see the `@Transactional` topic.

## Copying objects

- **Reference copy:** `b = a` shares one object.
- **Shallow copy:** new outer object, but fields that are references still point to the **same** inner objects (`Object.clone()` default, `ArrayList` copy constructor copies the array of references).
- **Deep copy:** copies the whole object graph so nothing is shared. Implement via copy constructors/factories (preferred), serialization round-trip, or libraries. `clone()` is generally discouraged: awkward contract and `Cloneable` is a marker with no methods.

## Marker interfaces, class loading, polymorphism

- A **marker interface** has no methods and tags a type with a capability that other code checks: `Serializable`, `Cloneable`, `RandomAccess`. Annotations are the modern alternative because they carry parameters and can target members.
- **Class loading:** the JVM loads classes lazily through a loader hierarchy: bootstrap (core JDK), platform, then application (**classpath**). Each loader delegates to its parent first ("parent delegation"), which prevents user code from replacing core classes.
- **Overloading** is resolved at compile time from static types; **overriding** is resolved at runtime from the actual object's class (dynamic dispatch via virtual method tables). Fields and static methods are not overridden, they are hidden.
- **Java is always pass-by-value:** for objects the value passed is a copy of the reference, so a method can mutate the object but cannot repoint the caller's variable.

## Interview questions

````qa
Q: Why are Strings immutable in Java?
A: It makes the string pool safe (shared instances), allows caching of `hashCode` so Strings work as reliable map keys, makes them inherently thread-safe, and prevents tampering with security-sensitive values (class names, file paths, URLs) after validation.

Q: What does `new String("a") == "a"` return and why?
A: false. `new` always allocates a new heap object, while the literal refers to the pooled instance. `equals` returns true, and `intern()` on the new string returns the pooled one.

Q: String vs StringBuilder vs StringBuffer?
A: String is immutable. StringBuilder is mutable and unsynchronised, ideal for single-threaded string building. StringBuffer is the synchronised, slower legacy equivalent. Use StringBuilder in loops instead of `+`.

Q: How do you create an immutable class?
A: Final class, private final fields, no setters, no leaking `this`, and defensive copies of mutable components both on the way in (constructor) and out (getters). Records give you the shallow-immutable version.

Q: Checked vs unchecked exceptions?
A: Checked exceptions extend `Exception` but not `RuntimeException` and must be caught or declared. Unchecked ones (`RuntimeException` and `Error`) need no handling. Use checked for recoverable external failures, unchecked for programming or unrecoverable errors, and avoid forcing `throws` through every layer.

Q: What happens if both the try block and the close() of a try-with-resources throw?
A: The try-body exception is thrown and the close exception is added as a suppressed exception, retrievable with `getSuppressed()`. Without try-with-resources a finally-block exception would mask the original.

Q: What does a return in a finally block do?
A: It overrides any return or exception from the try/catch, silently discarding the exception. It is almost always a bug.

Q: Shallow copy vs deep copy?
A: A shallow copy duplicates only the top-level object, so nested objects are shared between copy and original. A deep copy duplicates the entire reachable graph. Use copy constructors or serialization for deep copies; avoid `clone()`.

Q: What is a marker interface?
A: An interface with no members used to flag a class for special treatment by the JVM or libraries, such as `Serializable` or `Cloneable`. Annotations have largely replaced the pattern for new designs.

Q: Is Java pass-by-value or pass-by-reference?
A: Always pass-by-value. For objects the value is a copy of the reference, so mutations to the object are visible to the caller but reassigning the parameter is not.

Q: Method overloading vs overriding?
A: Overloading: same name, different parameters, chosen at compile time from the static types. Overriding: a subclass replaces an inherited instance method with the same signature, and the version that runs is chosen at runtime from the object's actual class.

Q: What is the classpath and how does class loading work?
A: The classpath lists where the application class loader finds `.class` files and jars. Loaders (bootstrap, platform, application) delegate to their parent first, then load from their own sources, so core classes cannot be shadowed by application classes.
````

## Knowledge check

````quiz
Q: What does this print?

```java
String s = "hi";
s.toUpperCase();
System.out.println(s);
```
- HI
+ hi
- null
- Compile error
E: The method returns a new string; `s` is unchanged.

Q: Which is **not** needed for a truly immutable class?
- `final` fields
- Defensive copies of mutable inputs
+ A `synchronized` getter
- A final class or private constructors preventing subclassing
E: Immutability removes the need for synchronisation.

Q: In try-with-resources, the body throws A and `close()` throws B. What does the caller see?
+ A, with B available as a suppressed exception
- B, with A lost
- Both thrown at once
- Neither
E: The primary exception is the one from the body.
````

## Quick revision

- Strings: immutable, pooled, cached hash. `new String` bypasses the pool.
- Immutable class: final class, private final fields, no setters, defensive copies.
- Exceptions: checked vs unchecked, try-with-resources + suppressed, never `return` in finally, keep the cause.
- Shallow vs deep copy; avoid `clone()`.
- Overload = compile time, override = runtime. Java is pass-by-value.
- **Trap:** `s.concat("x")` without assigning the result does nothing.
