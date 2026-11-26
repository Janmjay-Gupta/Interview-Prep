---
id: spring-proxies-aop
title: Proxies and AOP: JDK vs CGLIB and the self-invocation trap
subject: spring
group: core
order: 3
level: Advanced
frequency: high
tags: proxy, aop, cglib, jdk dynamic proxy, aspect, advice, pointcut, self-invocation, transactional, async, cacheable
summary: How Spring adds behaviour like transactions and caching by wrapping beans in proxies, the two proxy types, AOP advice types, and why this.method() silently bypasses it all.
---

## What it is and why it exists

Cross-cutting concerns (transactions, security checks, caching, logging, metrics, retries) would otherwise be copy-pasted into every method. **AOP (aspect-oriented programming)** lets you declare such behaviour once and apply it to many methods. Spring implements it with **proxies**: when you ask for a bean you receive a **wrapper object** that runs extra logic and then delegates to your real object (the *target*).

This single idea explains `@Transactional`, `@Async`, `@Cacheable`, `@Retryable`, `@PreAuthorize` and most "why doesn't my annotation work" questions.

## Fundamentals: AOP vocabulary

- **Aspect:** a class holding cross-cutting logic (`@Aspect`).
- **Join point:** a point in execution where advice can apply. In Spring AOP, always a **method execution** on a Spring bean.
- **Pointcut:** an expression selecting join points, e.g. `execution(* com.shop.service..*.*(..))` or `@annotation(Audited)`.
- **Advice:** what runs there: `@Before`, `@After` (always), `@AfterReturning`, `@AfterThrowing`, and `@Around` (wraps the call; can skip it, change arguments and results; the most powerful).
- **Weaving:** applying aspects to targets. Spring AOP does this at **runtime via proxies**. (AspectJ can weave at compile or load time and is not limited to proxies.)

```java
@Aspect @Component
class TimingAspect {
    @Around("@annotation(Timed)")
    Object time(ProceedingJoinPoint pjp) throws Throwable {
        long t0 = System.nanoTime();
        try { return pjp.proceed(); }                       // call the real method
        finally { log.info("{} took {} ms", pjp.getSignature(), (System.nanoTime() - t0) / 1_000_000); }
    }
}
```

## Internal working: two proxy types

| | JDK dynamic proxy | CGLIB proxy |
| --- | --- | --- |
| Mechanism | `java.lang.reflect.Proxy`, implements the bean's **interfaces** | Generates a **subclass** of the bean's class at runtime |
| Requires | target implements an interface | non-`final` class; non-`final`, non-`private` methods |
| Injection | by interface type only | by class or interface |
| Default in Spring Boot | no | **yes** (`spring.aop.proxy-target-class=true`) |

```mermaid
sequenceDiagram
  participant Caller as Caller (another bean)
  participant P as Proxy
  participant I as Interceptor chain
  participant T as Target bean
  Caller->>P: orderService.placeOrder()
  P->>I: apply advice (begin transaction)
  I->>T: placeOrder()
  T-->>I: result or exception
  I-->>P: commit or rollback
  P-->>Caller: result
```

The proxy is created by an auto-proxy `BeanPostProcessor` **after initialisation** (see the lifecycle topic). Other beans are injected with the **proxy**, never the raw target.

## The self-invocation trap

When a method in the bean calls another method on `this`, the call goes straight to the **target**, not through the proxy. The advice for the second method never runs.

```java title="SelfInvocationDemo.java" run
import java.lang.reflect.Proxy;

public class SelfInvocationDemo {
    interface OrderService { void placeOrder(); void audit(); }

    static class OrderServiceImpl implements OrderService {
        public void placeOrder() { System.out.println("placeOrder body"); this.audit(); }   // 'this' is the raw target
        public void audit()      { System.out.println("audit body"); }
    }

    public static void main(String[] args) {
        OrderService target = new OrderServiceImpl();
        OrderService proxy = (OrderService) Proxy.newProxyInstance(
            OrderService.class.getClassLoader(), new Class<?>[]{OrderService.class},
            (p, method, a) -> {
                System.out.println("[tx begin] " + method.getName());
                try { return method.invoke(target, a); }
                finally { System.out.println("[tx commit] " + method.getName()); }
            });
        proxy.placeOrder();
    }
}
```

```output
[tx begin] placeOrder
placeOrder body
audit body
[tx commit] placeOrder
```

There is no `[tx begin] audit`: the nested call bypassed the proxy. This is exactly what happens with `@Transactional(REQUIRES_NEW)`, `@Async`, `@Cacheable` and `@Retryable` on a method called from the same class.

**Fixes:**

1. **Move the method to another bean** and inject it (the cleanest and most testable).
2. Inject the bean into itself (`@Lazy @Autowired OrderService self;`) and call `self.audit()`.
3. `AopContext.currentProxy()` with `@EnableAspectJAutoProxy(exposeProxy = true)`.
4. Switch to AspectJ weaving (heavier build).

### Other reasons "my annotation does nothing"

- The method is `private`, `static` or in a `final` class/method (CGLIB cannot override it). Modern Spring with class-based proxies can advise `protected` and package-private methods, but never `private`.
- The class is not a Spring bean (`new`-ed manually).
- Called from `@PostConstruct` or a constructor (proxy not yet created).
- Annotation placed on an interface method with class-based proxying in old setups, or `@EnableTransactionManagement`/`@EnableAsync` missing outside Boot.
- Exceptions caught inside the method before they reach the interceptor.

## Real-world usage

- **Audit and metrics** aspects across all service methods.
- **Idempotency or rate-limit checks** applied by an annotation.
- **Security** (`@PreAuthorize`) via method interceptors.
- **Performance cost:** each proxied call adds an interceptor chain traversal. It is negligible for service calls, but do not advise tiny hot-loop methods.

## Interview questions

````qa
Q: What is a proxy in a Spring Boot application?
A: A generated wrapper around a bean that intercepts method calls to add behaviour (transactions, caching, async, security, custom aspects) before and after delegating to the real target. Other beans are injected with the proxy. Spring uses JDK dynamic proxies for interface-based beans and CGLIB subclasses otherwise; Boot defaults to CGLIB.

Q: JDK dynamic proxy vs CGLIB?
A: JDK proxies implement the target's interfaces using `java.lang.reflect.Proxy` and require the bean to have an interface. CGLIB creates a runtime subclass of the target class, so it needs a non-final class and non-final methods but not an interface. Spring Boot defaults to CGLIB proxies.

Q: Why does @Transactional not work when called from another method in the same class?
A: The call uses `this`, which refers to the raw target, so it never passes through the proxy that holds the transaction interceptor. Move the method to a separate bean, call it through an injected self-reference, or use AspectJ weaving.

Q: Explain the different advice types.
A: `@Before` runs before the method; `@AfterReturning` after normal return; `@AfterThrowing` after an exception; `@After` after either (like finally); `@Around` wraps the call, controls whether and how the method proceeds and can modify arguments and the result.

Q: What is a pointcut vs a join point?
A: A join point is a possible interception point (in Spring AOP, a method execution). A pointcut is the expression that selects which join points an advice applies to.

Q: Can Spring AOP advise private methods or final classes?
A: No for private methods and for final classes or final methods under CGLIB, because proxies work by overriding or by interface dispatch. Use AspectJ if you need that.

Q: Spring AOP vs AspectJ?
A: Spring AOP is proxy-based, runtime, method-execution only, and works only on Spring beans. AspectJ weaves bytecode at compile or load time, supports field access, constructors and any class, with more power and more build complexity.

Q: How would you implement a custom annotation for audit logging?
A: Define `@Audited`, write an `@Aspect` with an `@Around("@annotation(Audited)")` advice that logs before and after calling `proceed()`, ensure the class is a bean, and remember the self-invocation limitation.
````

## Knowledge check

````quiz
Q: `@Transactional` on method `b()`; method `a()` in the same class calls `this.b()`, and `a()` is called by another bean. Is `b()` transactional?
- Yes, always
+ No, the internal call bypasses the proxy
- Only if `b()` is public
- Only with `REQUIRES_NEW`
E: Only calls that arrive through the proxy trigger the interceptor.

Q: Which proxy mechanism does Spring Boot use by default?
- JDK dynamic proxies
+ CGLIB subclass proxies
- AspectJ compile-time weaving
- Bytecode instrumentation agent
E: `spring.aop.proxy-target-class` defaults to true in Boot.

Q: Which advice type can prevent the target method from executing?
- `@Before`
- `@After`
+ `@Around`
- `@AfterReturning`
E: `@Around` decides whether to call `proceed()`.
````

## Quick revision

- Proxy wraps the bean; callers get the proxy; features live in the proxy only.
- JDK = interface-based; CGLIB = subclass (Boot default; no final, no private).
- Advice types: Before, After, AfterReturning, AfterThrowing, Around.
- Self-invocation, private/final methods, non-bean objects and `@PostConstruct` bypass it.
- **Trap:** `@Transactional` / `@Async` / `@Cacheable` on a method called via `this` does nothing.
