---
id: solid-and-patterns
title: SOLID principles and design patterns
subject: java
group: oop
order: 2
level: Core
frequency: high
tags: solid, liskov, dependency inversion, singleton, factory, strategy, builder, observer, adapter, design patterns, thread-safe singleton
summary: Each SOLID principle with a violation and its fix, dependency injection without a framework, and the patterns interviewers ask for: thread-safe Singleton, Factory, Strategy, Builder, Observer.
---

## What it is and why it exists

SOLID is five guidelines for classes that are **easy to change without breaking other code**. Design patterns are named solutions to recurring design problems. Interviewers want a concrete example from *your* code, not definitions.

## SOLID with a violation and a fix

| Principle | Idea | Violation | Fix |
| --- | --- | --- | --- |
| **S**ingle Responsibility | A class has one reason to change | `OrderService` validates, saves, emails and formats invoices | Split into `OrderValidator`, `OrderRepository`, `Notifier`, `InvoiceFormatter` |
| **O**pen/Closed | Open for extension, closed for modification | Adding a payment type means editing a growing `if/else` | `PaymentStrategy` interface, one class per type, register new ones without touching old code |
| **L**iskov Substitution | A subtype must work wherever its parent is expected | `ReadOnlyList extends List` throws `UnsupportedOperationException` on `add`; `Square extends Rectangle` breaks `setWidth` | Do not inherit when the subtype cannot honour the contract; prefer composition or narrower interfaces |
| **I**nterface Segregation | Don't force clients to depend on methods they don't use | `Worker { work(); eat(); }` forces robots to implement `eat` | Small role interfaces (`Workable`, `Feedable`) |
| **D**ependency Inversion | Depend on abstractions, not concretions; high-level policy must not depend on low-level detail | `OrderService` does `new MySqlOrderRepository()` | `OrderService` depends on `OrderRepository` interface, supplied from outside |

**Liskov in one sentence:** if code works with a `Parent`, passing any `Child` must not break it (no stronger preconditions, no weaker postconditions, no surprise exceptions).

### Dependency injection in plain Java (no Spring)

DI means a class **receives** its collaborators instead of creating them. The place that wires everything is the **composition root** (usually `main`).

```java title="PlainDiDemo.java" run
public class PlainDiDemo {
    interface PaymentStrategy { String pay(int amount); }
    record CardPayment() implements PaymentStrategy { public String pay(int a) { return "card:" + a; } }
    record UpiPayment() implements PaymentStrategy { public String pay(int a) { return "upi:" + a; } }

    interface Notifier { void send(String msg); }

    // High-level policy depends only on abstractions (DIP), is closed to new payment types (OCP)
    static class CheckoutService {
        private final PaymentStrategy payment;
        private final Notifier notifier;
        CheckoutService(PaymentStrategy payment, Notifier notifier) {   // constructor injection
            this.payment = payment;
            this.notifier = notifier;
        }
        void checkout(int amount) { notifier.send("paid via " + payment.pay(amount)); }
    }

    public static void main(String[] args) {
        // composition root: the only place that knows the concrete classes
        Notifier console = msg -> System.out.println("notify -> " + msg);
        new CheckoutService(new CardPayment(), console).checkout(500);
        new CheckoutService(new UpiPayment(), console).checkout(250);       // new behaviour, no edit to CheckoutService
    }
}
```

```output
notify -> paid via card:500
notify -> paid via upi:250
```

Because `CheckoutService` only sees interfaces, tests pass a fake `Notifier` with no framework. Spring's container simply automates this wiring.

## Patterns you will be asked about

### Singleton (and making it thread-safe)

Guarantee one instance. Options, best first:

1. **Enum singleton:** `enum Config { INSTANCE }`. Thread-safe, serialization-safe and reflection-safe (Joshua Bloch's recommendation).
2. **Holder idiom:** a private static nested class holds the instance; the JVM initialises classes lazily and thread-safely.
3. **Double-checked locking** with a `volatile` field (see the Memory Model topic).

Pitfalls: a plain lazy `if (instance == null)` is a race; reflection and serialization can create a second instance of a non-enum; a Singleton is global mutable state that makes testing hard. In Spring, beans are singleton-**scoped** by default (one per container), which is not the same thing as the GoF pattern (and lets you inject and test them).

### Factory

Encapsulate object creation behind a method so callers depend on an interface, not a class: `NotificationFactory.create("EMAIL")`. Use it when the concrete type depends on input or configuration. In Spring, a `Map<String, PaymentStrategy>` injected by bean name often replaces a hand-written factory.

### Strategy

Interchangeable algorithms behind one interface (the payment example above). Java lambdas make it tiny: `Comparator` is a Strategy.

### Builder

Construct complex objects step by step when a constructor would have many optional parameters, producing an immutable result. Lombok's `@Builder` or a hand-written static nested `Builder` class. Avoids "telescoping constructors" and unreadable `new User(null, "x", null, true)`.

### Observer

A subject notifies registered observers of changes without knowing who they are (event listeners, `ApplicationEventPublisher` in Spring, Kafka consumers conceptually). Pitfall: forgetting to unregister listeners leaks memory.

### Adapter

Wrap an incompatible interface so it fits the one your code expects, for example wrapping a third-party payment SDK behind your `PaymentGateway` interface so you can swap or mock it.

## Interview questions

````qa
Q: Explain the Liskov Substitution Principle with an example.
A: Objects of a subtype must be usable anywhere the supertype is expected without breaking correctness. Example: `Square extends Rectangle` overrides `setWidth` to also change the height; code that assumes setting the width leaves the height alone now fails. Fix it by not modelling `Square` as a subclass of mutable `Rectangle`, or by using immutability or a common `Shape` interface.

Q: Explain the Interface Segregation Principle.
A: Clients should not be forced to depend on methods they do not use. Split fat interfaces into small, role-specific ones so implementers only provide relevant behaviour, which also reduces the ripple effect of changes.

Q: Explain the Dependency Inversion Principle and how it differs from dependency injection.
A: DIP is a design principle: high-level modules depend on abstractions, and low-level modules implement those abstractions. Dependency injection is a technique to achieve it by passing collaborators in from outside (constructor, setter). The container (Spring) is a tool that automates injection.

Q: How would you do dependency injection without Spring?
A: Define interfaces for collaborators, accept them in constructors and wire concrete implementations in one composition root such as `main`. In tests, pass fakes or mocks instead.

Q: How do you write a thread-safe Singleton?
A: Prefer an enum singleton, or the holder idiom (lazy, thread-safe via class initialisation). Double-checked locking is correct only with a `volatile` instance field. A simple `synchronized getInstance()` is correct but locks on every call.

Q: Singleton pattern vs Spring singleton scope?
A: The GoF Singleton enforces one instance per class loader through the class itself. Spring's singleton scope means one instance per application context, managed by the container, injectable and replaceable in tests. Spring can still create more than one instance of a class (for example under different bean names).

Q: When would you use the Factory pattern?
A: When the concrete class to instantiate depends on runtime input or configuration and callers should depend only on an interface, for example creating a notification sender per channel, or a parser per file type.

Q: Strategy vs Factory?
A: Factory is about creating the right object. Strategy is about swapping behaviour at runtime through a common interface. They are often combined: a factory chooses which strategy to return.

Q: When is the Builder pattern useful?
A: For objects with many parameters or optional fields, where it gives readable construction, validation in `build()` and immutable results, avoiding telescoping constructors.

Q: What is the Observer pattern and where have you used it?
A: Subjects publish events to registered observers without coupling to them. Examples: Spring application events and `@EventListener`, UI event listeners, and message-based notifications. Take care to unregister observers to avoid leaks.

Q: What is the Open/Closed Principle in practice?
A: Add behaviour by adding code (a new Strategy implementation) rather than editing existing, tested code. Long `if/else` or `switch` chains on type are the usual smell.
````

## Knowledge check

````quiz
Q: A subclass overrides a method to throw `UnsupportedOperationException` where the parent worked fine. Which principle is violated?
- Single Responsibility
- Open/Closed
+ Liskov Substitution
- Dependency Inversion
E: Callers using the parent type can now break, which is exactly an LSP violation.

Q: Which singleton implementation is inherently thread-safe, serialization-safe and reflection-safe?
- A `synchronized` lazy getter
- Double-checked locking
+ An enum with one constant
- A public static final field in a normal class
E: The JVM guarantees enum instances are created once and protects them against reflection and serialization.

Q: `new MySqlRepository()` inside a service constructor most directly violates:
+ Dependency Inversion
- Interface Segregation
- Liskov Substitution
- Single Responsibility only
E: The high-level class depends on a concrete low-level class instead of an abstraction.
````

## Quick revision

- SOLID: one reason to change; extend, don't edit; subtypes substitutable; small interfaces; depend on abstractions.
- DI = pass collaborators in; the composition root wires them. DIP is the principle, DI the technique.
- Singleton: enum or holder; DCL needs `volatile`. Spring singleton scope is not the GoF pattern.
- Strategy (swap behaviour), Factory (create), Builder (construct), Observer (notify), Adapter (translate).
- **Trap:** Liskov is about behavioural contracts, not just compiling subtype relationships.
