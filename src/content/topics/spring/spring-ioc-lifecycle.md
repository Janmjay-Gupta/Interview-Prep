---
id: spring-ioc-lifecycle
title: Spring IoC container, ApplicationContext and the bean lifecycle
subject: spring
group: core
order: 1
level: Core
frequency: high
tags: ioc, beanfactory, applicationcontext, bean lifecycle, postconstruct, beanpostprocessor, scope, singleton, prototype, spring vs spring boot
summary: What the container actually does at startup, BeanFactory versus ApplicationContext, the exact order of the bean lifecycle callbacks, and why singleton beans must be stateless.
---

## What it is and why it exists

**Inversion of Control (IoC):** instead of your code creating and wiring its dependencies (`new OrderRepository()`), a **container** creates objects, wires them together and manages their lifetime. **Dependency Injection (DI)** is the mechanism: the container hands each object what it needs.

**Spring vs Spring Boot:** Spring Framework is the container plus modules (MVC, Data, Security, AOP...). **Spring Boot** is an opinionated layer on top: starters (curated dependency sets), **auto-configuration**, an embedded server, externalised configuration and Actuator. Boot does not replace Spring; it removes the wiring boilerplate. (Details in the auto-configuration topic.)

## BeanFactory vs ApplicationContext

| | `BeanFactory` | `ApplicationContext` |
| --- | --- | --- |
| Role | Basic container: create and wire beans | Full-featured container; **extends** `BeanFactory` |
| Singleton creation | **Lazy**, on first `getBean` | **Eager** at startup (config errors fail fast) |
| Extras | none | Events (`ApplicationEvent`), i18n `MessageSource`, `Environment` and profiles, resource loading, **automatic** `BeanPostProcessor`/`BeanFactoryPostProcessor` registration, annotation support |
| Use | Rarely directly (memory-constrained legacy) | Always, in practice |

## Internal working: startup (`refresh()`)

```mermaid
flowchart TD
  A["Load bean definitions<br/>component scan, @Configuration, @Bean, auto-configuration"] --> B["BeanFactoryPostProcessors run<br/>edit definitions, resolve placeholders"]
  B --> C["Register BeanPostProcessors"]
  C --> D["Instantiate all non-lazy singletons<br/>(dependencies first)"]
  D --> E["Publish ContextRefreshedEvent<br/>start web server"]
```

Everything is first a **BeanDefinition** (metadata: class, scope, dependencies). Instances are created from definitions after post-processors had their chance to change them. That is why you can swap a bean or change a property without touching the class.

### The bean lifecycle, in order

```mermaid
sequenceDiagram
  participant C as Container
  participant B as Bean
  C->>B: 1. Instantiate (constructor)
  C->>B: 2. Inject dependencies (fields, setters)
  C->>B: 3. Aware callbacks (BeanNameAware, ApplicationContextAware)
  C->>B: 4. BeanPostProcessor.postProcessBeforeInitialization
  C->>B: 5. @PostConstruct
  C->>B: 6. InitializingBean.afterPropertiesSet
  C->>B: 7. custom init-method (@Bean(initMethod))
  C->>B: 8. BeanPostProcessor.postProcessAfterInitialization (AOP proxies created here)
  Note over C,B: Bean is ready and in use
  C->>B: 9. @PreDestroy
  C->>B: 10. DisposableBean.destroy
  C->>B: 11. custom destroy-method
```

Key points:

- With **constructor injection** (the preferred style) steps 1 and 2 are the same call.
- `@PostConstruct` runs in step 5, via the `CommonAnnotationBeanPostProcessor`. Use it for validation and warm-up that needs injected dependencies.
- **Proxies for `@Transactional`, `@Async`, `@Cacheable` and AOP are created in step 8.** So calling a `@Transactional` method *from `@PostConstruct`* runs without a transaction: the proxy does not exist yet.
- `@PreDestroy` is **not called for prototype beans**; the container does not track them after handing them out.

## Scopes

| Scope | Instances | Notes |
| --- | --- | --- |
| `singleton` (default) | one per container | Shared across **all threads**: keep it stateless |
| `prototype` | new per request for the bean | Container does not manage destruction |
| `request`, `session` | per HTTP request / session | Web only |

> [!TRAP]
> A singleton with a mutable instance field (a counter, a `SimpleDateFormat`, a request-scoped value) is a **race condition**, because every request thread shares it. Keep singleton beans stateless or use thread-safe state. Injecting a `prototype` into a `singleton` gives you **one** prototype instance, created once; use `ObjectProvider<T>` or `@Lookup` to get a fresh one each time.

## Code

```java
@Configuration
class AppConfig {
    @Bean(initMethod = "start", destroyMethod = "stop")
    ConnectionPool pool(DataSourceProps props) {      // props is injected: a dependency of this bean
        return new ConnectionPool(props.url());
    }
}

@Component
class Warmup {
    private final ConnectionPool pool;
    Warmup(ConnectionPool pool) { this.pool = pool; }   // constructor injection

    @PostConstruct void init()  { pool.ping(); }       // after injection, before the bean is "ready"
    @PreDestroy   void close() { pool.stop(); }        // on context shutdown
}
```

## Real-world usage

- **Fail-fast startup:** misconfiguration (missing bean, bad property) fails at startup instead of at the first request, because singletons are eager.
- **Custom `BeanPostProcessor`:** how Spring itself adds proxies, validation and metrics; you can use one to wrap every bean of a type.
- **Startup time:** thousands of eager beans slow boot and cold starts; use `@Lazy` or `spring.main.lazy-initialization=true` selectively, accepting that errors then appear later.

## Interview questions

````qa
Q: Spring vs Spring Boot?
A: Spring is the framework: the IoC container and modules like MVC, Data and Security, which you configure yourself. Spring Boot builds on it to cut configuration: starters bundle compatible dependencies, auto-configuration creates beans based on what is on the classpath and in the properties, and it provides an embedded server, externalised config and Actuator. Boot is not a different framework.

Q: What are ApplicationContext and BeanFactory used for, and how do they differ?
A: Both are the IoC container that creates and wires beans. `BeanFactory` is the minimal interface with lazy bean creation. `ApplicationContext` extends it and adds eager singleton initialisation, event publication, internationalisation, environment/profile support, resource loading and automatic registration of bean post-processors. Applications use ApplicationContext.

Q: Explain the Spring bean lifecycle.
A: The container instantiates the bean, injects dependencies, calls Aware callbacks, runs `postProcessBeforeInitialization`, then `@PostConstruct`, `afterPropertiesSet` and any custom init method, then `postProcessAfterInitialization` (where AOP proxies are created). The bean is then used until shutdown, when `@PreDestroy`, `DisposableBean.destroy` and the custom destroy method run. Prototype beans are not destroyed by the container.

Q: What is dependency injection and why is it useful?
A: The container supplies a class's collaborators instead of the class creating them. It decouples classes from concrete implementations (DIP), makes unit testing easy with fakes or mocks, and centralises configuration and lifecycle.

Q: How does Spring manage dependencies between beans?
A: It reads bean definitions, builds a dependency graph by resolving each injection point by type (then qualifier or name), creates dependencies first and injects them, keeping singletons in a cache. A missing or ambiguous dependency fails startup.

Q: Singleton beans are shared across threads. What does that imply?
A: They must be stateless or thread-safe. Per-request data belongs in method parameters, request-scoped beans or local variables, never in instance fields of a singleton.

Q: What is a BeanPostProcessor?
A: A hook called for every bean before and after initialisation, letting you modify or wrap it. Spring uses it for `@Autowired` processing, `@PostConstruct`, validation and creating AOP proxies, which is why proxy-based features apply only after initialisation.

Q: How do you run code at startup or shutdown?
A: `@PostConstruct` or `InitializingBean` for per-bean init, `ApplicationRunner`/`CommandLineRunner` or `ApplicationReadyEvent` for application-level startup work, and `@PreDestroy` or `SmartLifecycle` for shutdown.

Q: What happens when you inject a prototype bean into a singleton?
A: The singleton receives one prototype instance at creation and keeps it, so it is effectively a singleton too. Use `ObjectProvider<T>`, `@Lookup` or a scoped proxy to get a new instance per use.

Q: What is the difference between IoC and DI?
A: Inversion of Control is the broad principle: the framework, not your code, controls creating objects and calling your code. Dependency Injection is one technique for achieving it: the container supplies an object's collaborators (through the constructor, setter or field) instead of the object creating them. IoC is the idea, DI is how Spring implements it (other IoC forms include callbacks and the template method pattern).

Q: What are the types of bean scopes in Spring?
A: `singleton` (default, one instance per container), `prototype` (a new instance each time it is requested), and the web scopes `request` (one per HTTP request), `session` (one per HTTP session), `application` (one per ServletContext) and `websocket`. Custom scopes are possible. Singletons must be thread-safe; a prototype injected into a singleton needs `ObjectProvider` or a scoped proxy to get a fresh instance each time.
````

## Knowledge check

````quiz
Q: During which lifecycle step are AOP/transaction proxies normally created?
- Constructor call
- `@PostConstruct`
+ `BeanPostProcessor.postProcessAfterInitialization`
- `@PreDestroy`
E: Auto-proxy creators are bean post-processors that wrap the bean after initialisation.

Q: A `@Transactional` method is called from the same bean's `@PostConstruct`. What happens?
- It runs transactionally
+ No transaction is active, because the proxy is not in place yet
- It throws `BeanCreationException`
- It runs twice
E: Post-initialisation proxy creation happens after `@PostConstruct`.

Q: Which scope is used when you do not specify one?
- prototype
- request
+ singleton
- session
E: Singleton is the default, so beans must be thread-safe.
````

## Quick revision

- Container = BeanDefinitions, post-processors, eager singleton creation.
- ApplicationContext extends BeanFactory and is eager; BeanFactory is lazy and minimal.
- Order: construct, inject, Aware, before-init, `@PostConstruct`, `afterPropertiesSet`, init-method, after-init (proxy), ... `@PreDestroy`.
- Singletons are shared: stateless only. Prototype-in-singleton needs `ObjectProvider`.
- **Trap:** transactional or async behaviour is absent inside `@PostConstruct`.
