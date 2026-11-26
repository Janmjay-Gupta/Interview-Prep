---
id: spring-di-circular
title: Dependency injection styles, circular dependencies and @Lazy
subject: spring
group: core
order: 2
level: Core
frequency: high
tags: dependency injection, constructor injection, field injection, circular dependency, lazy, primary, qualifier, autowired, three-level cache, immutability
summary: Why constructor injection is preferred, how Spring resolves candidates, why circular dependencies happen and the ways to break them, and what @Lazy really does at an injection point.
---

## What it is and why it exists

Spring can supply a dependency through a **constructor**, a **setter** or directly into a **field**. All three give you a wired object; they differ in safety, testability and how problems show up.

| Style | Example | Issues |
| --- | --- | --- |
| **Constructor** | `OrderService(Repo r)` | none significant; **preferred** |
| Setter | `@Autowired void setRepo(Repo r)` | object can be used before it is wired; mutable; fine for truly optional deps |
| Field | `@Autowired private Repo repo;` | hidden dependencies, needs reflection or Spring to test, cannot be `final`, easy to create too many dependencies unnoticed |

## Why constructor injection is preferred

1. **Immutability:** dependencies can be `final`, so the object is fully built and never half-initialised.
2. **Required dependencies are explicit:** you cannot construct the object without them, and a missing one fails at startup, not with a `NullPointerException` later.
3. **Testability:** `new OrderService(mockRepo)` needs no Spring, no reflection.
4. **Design feedback:** a constructor with 8 parameters is visible evidence the class does too much (SRP).
5. **Exposes circular dependencies early** instead of hiding them (see below).

Since Spring 4.3 a single constructor needs no `@Autowired`. With Lombok: `@RequiredArgsConstructor` on a class with `final` fields.

## How Spring picks the bean to inject

1. By **type**. One candidate: done.
2. Several candidates: `@Primary` bean wins, or `@Qualifier("name")` picks explicitly, or a parameter/field **name** matching a bean name is used as the fallback.
3. None and the dependency is required: startup fails with `NoSuchBeanDefinitionException`. Several and no tie-break: `NoUniqueBeanDefinitionException`.

`@Primary` = "the default choice"; `@Qualifier` = "this specific one at this injection point" and overrides `@Primary`. Inject `List<PaymentStrategy>` or `Map<String, PaymentStrategy>` to receive **all** implementations (a common replacement for factories).

## Circular dependencies

A needs B and B needs A:

```java
@Service class A { A(B b) {} }
@Service class B { B(A a) {} }      // startup fails
```

**Why it breaks with constructors:** to build A, Spring needs a finished B; to build B it needs a finished A. There is no object to hand out yet. Spring reports `BeanCurrentlyInCreationException` and, since **Spring Boot 2.6**, circular references are **prohibited by default** (`spring.main.allow-circular-references=false`).

**Why field/setter cycles used to "work":** Spring keeps three caches of singletons: fully built (`singletonObjects`), **early references** to half-built beans (`earlySingletonObjects`) and factories that can produce an early reference (`singletonFactories`). It instantiates A (constructor only), exposes an early reference, injects it into B, finishes B, then finishes A. This hides a design problem and can inject a not-yet-proxied or half-initialised object, which is why it is now off by default.

### How to resolve a cycle (best first)

1. **Redesign.** A cycle usually means two classes share a hidden third responsibility. Extract the shared logic into a new class C that both depend on, or invert one side with an **event** (A publishes an event, B listens).
2. **Use `@Lazy` on one injection point:** `A(@Lazy B b)`. Spring injects a lightweight **proxy**; the real B is resolved on first method call, after both beans exist.
3. **Setter or `ObjectProvider<B>` injection** for one side, resolved when needed.
4. Last resort: allow circular references via the property (not recommended).

## What `@Lazy` actually means

- On a **class/`@Bean`**: the bean is **not created at startup**; it is created the first time something asks for it.
- On an **injection point** (`@Lazy` constructor parameter or field): Spring injects a **proxy** now and creates/looks up the real bean on the first call.

**Can a `@Lazy` component be injected via constructor injection?** Yes, but with a subtlety. If the *injection point* is not itself `@Lazy`, the consumer needs a real object to finish its constructor, so the lazy bean **is created at that moment** (the class-level `@Lazy` has no effect for that consumer). To keep it truly lazy, put `@Lazy` on the constructor parameter too, which injects the proxy.

```java
@Service
class ReportService {
    private final HeavyExporter exporter;
    ReportService(@Lazy HeavyExporter exporter) { this.exporter = exporter; }   // proxy now, real bean on first use
}
```

## Real-world usage

- A `UserService` and `NotificationService` that call each other: extract a `UserEventPublisher` or use events.
- Optional collaborators: `ObjectProvider<Metrics>` with `getIfAvailable()`.
- Heavy, rarely used beans (report generators, SDK clients): `@Lazy` to save startup time and memory.

## Interview questions

````qa
Q: What is dependency injection?
A: A way of giving an object its collaborators from outside (via constructor, setter or field) instead of having it create them. Spring's container does this wiring based on bean definitions, which decouples classes from concrete implementations and enables easy testing.

Q: Why is constructor injection preferred over setter or field injection?
A: It makes dependencies explicit and mandatory, allows `final` fields and therefore immutable objects, guarantees the object is fully initialised, makes unit tests plain `new` calls without Spring or reflection, and surfaces too many dependencies and circular references early. Field injection hides all of that and needs a container to test.

Q: What is a circular dependency and how do you resolve it?
A: Two or more beans depend on each other, directly or indirectly. With constructors Spring cannot build either first, and Boot 2.6+ forbids cycles by default. Resolve it by redesigning (extract a third bean or use events), or by breaking one edge with `@Lazy` on an injection point, setter or `ObjectProvider` injection. Allowing circular references is a last resort.

Q: How did Spring resolve circular dependencies for setter/field injection historically?
A: With a three-level singleton cache: it instantiates the first bean, registers an early reference factory, injects that early reference into the second bean, finishes the second and then finishes the first. It works only for singletons with setter/field injection, never for constructor injection.

Q: Can a `@Lazy` component be injected through constructor injection?
A: Yes. But unless the constructor parameter is also `@Lazy`, the bean is instantiated when the consumer is created, because the constructor needs a real object. With `@Lazy` on the parameter Spring injects a proxy and defers creation until first use.

Q: `@Primary` vs `@Qualifier`?
A: `@Primary` marks the default candidate when several beans match by type. `@Qualifier` selects a specific bean at an injection point and overrides the primary. Use `@Primary` for the common case and `@Qualifier` for exceptions.

Q: What happens if two beans match and you specify nothing?
A: Spring first tries to match the injection point's name against bean names; if that fails it throws `NoUniqueBeanDefinitionException` at startup.

Q: How do you inject all implementations of an interface?
A: Declare a `List<MyInterface>` or `Map<String, MyInterface>` parameter. Spring injects every matching bean (map key is the bean name), which is handy for strategy selection.

Q: What are @Component, @Service, @Repository and @Controller?
A: All are stereotypes registering a bean through component scanning. `@Service` and `@Controller` are semantic markers; `@Repository` additionally enables **persistence exception translation**, converting vendor exceptions to Spring's `DataAccessException` hierarchy.
````

## Knowledge check

````quiz
Q: Two services inject each other through constructors. What happens on Spring Boot 3 by default?
- It works through the three-level cache
+ Startup fails with a circular reference error
- One of them is created lazily
- Spring silently injects null
E: Constructor cycles cannot be resolved, and Boot disallows circular references by default.

Q: Which gives you a lazy proxy at the injection point?
- `@Lazy` only on the class
+ `@Lazy` on the constructor parameter
- `@Primary`
- `@Scope("prototype")`
E: A lazy-resolution proxy is created only when the injection point is marked `@Lazy`.

Q: What does `@Qualifier("a")` do when a `@Primary` bean also exists?
+ It wins over `@Primary` at that injection point
- It is ignored
- It causes an error
- It makes both beans injected
E: The qualifier is the more specific instruction.
````

## Quick revision

- Constructor injection: final fields, testable, explicit, exposes cycles and bloated classes.
- Resolution: by type, then `@Primary`/`@Qualifier`, then name. Collections inject all candidates.
- Cycle: redesign first; `@Lazy` on one edge as a tool; Boot 2.6+ bans cycles by default.
- Class-level `@Lazy` is defeated by a non-lazy injection point.
- **Trap:** "setter injection fixes circular dependencies" hides the design flaw.
