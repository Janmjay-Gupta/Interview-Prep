---
id: code-review-checklist
title: Live code review: what to look for and how to say it
subject: design
group: review
order: 1
level: Core
frequency: high
tags: code review, null safety, optional, bigdecimal, exceptions, concurrency, n+1, spring, security, readability, clean code
summary: A prioritised checklist for reviewing a Java snippet out loud (bugs first, then performance and design), a runnable before-and-after of the classic null-check problem, and snippets to practise on.
---

## What it is and why it exists

Some Round 3 interviewers hand you Java code and ask for comments and improvements. They are testing whether you can spot **real defects** quickly, explain **why they matter in production**, and propose a fix. Prioritise: **bugs and security first, then performance, then design and readability.** For each comment say three things: the issue, the production consequence, the fix.

## The checklist (in priority order)

| Category | Smells to spot | Fix to propose |
| --- | --- | --- |
| **Correctness and null safety** | Chains like `order.getCustomer().getAddress().getCity()` with no null checks; nested `if`s; `==` on Strings or boxed `Integer`; `equals` without `hashCode`; `double` for money; `new BigDecimal(0.1)` | Guard clauses, `Optional.ofNullable(...).map(...)`, `Objects.requireNonNull` at boundaries, `.equals` on a constant (`"x".equals(s)`), `BigDecimal.valueOf` or the String constructor |
| **Exceptions and resources** | `catch (Exception e) {}` or only `printStackTrace()`; returning `null` on error; manual close without `finally`; swallowing `InterruptedException` | Catch specific exceptions, log with context, rethrow or wrap with the cause, try-with-resources, restore the interrupt flag |
| **Concurrency** | Mutable fields in a singleton Spring bean; shared `HashMap`; `SimpleDateFormat` as a static field; check-then-act; non-volatile stop flag | Stateless beans, `ConcurrentHashMap.compute/merge`, `DateTimeFormatter`, atomics or proper locking |
| **Collections and streams** | `list.remove` inside for-each; `containsKey` then `get`; returning internal mutable lists; raw types; side effects in `map`/`peek`; `LinkedList.get(i)` in a loop | `removeIf`, `getOrDefault`/`computeIfAbsent`, `List.copyOf`/unmodifiable views, generics, `forEach`/collectors |
| **Performance** | DB or HTTP call inside a loop (N+1); loading all rows with `findAll()`; string `+` in loops; creating `ObjectMapper` or `RestTemplate` per call | Batch/IN queries or fetch joins, `Pageable`, `StringBuilder`, singleton reusable beans |
| **Spring specifics** | Field injection; `@Transactional` on private or self-invoked methods; business logic in controllers; returning JPA entities from endpoints; no `@Valid`; hard-coded URLs and secrets; remote call inside a transaction | Constructor injection, separate bean, service layer, DTOs, Bean Validation, `@ConfigurationProperties`, move the remote call out of the transaction |
| **Security and logging** | SQL built by string concatenation; logging passwords, tokens or card numbers; missing authorisation checks; trusting client input | Parameterised queries/JPA, masking, method security, validation |
| **Design and readability** | Long `if/else` on type; god methods; magic numbers and strings; unclear names; `new`-ing dependencies inside classes; missing tests | Strategy/polymorphism, extract methods, constants/enums, dependency injection, add unit tests |

## Worked example: the nested-if null problem

```java title="ReviewDemo.java" run
import java.math.BigDecimal;
import java.util.Optional;

public class ReviewDemo {
    record Address(String city) {}
    record Customer(Address address) {}
    record Order(Customer customer, BigDecimal amount) {}

    // BEFORE: NullPointerException if customer or address is missing
    static boolean unsafe(Order o) {
        return o.customer().address().city().equals("Pune");
    }

    // AFTER: null-safe chain, constant-first equals, no nesting
    static boolean safe(Order o) {
        return Optional.ofNullable(o)
            .map(Order::customer).map(Customer::address).map(Address::city)
            .map("Pune"::equals).orElse(false);
    }

    public static void main(String[] args) {
        Order noAddress = new Order(new Customer(null), new BigDecimal("1500"));
        try { unsafe(noAddress); } catch (NullPointerException e) { System.out.println("unsafe: NullPointerException"); }
        System.out.println("safe: " + safe(noAddress));
        System.out.println("safe in Pune: " + safe(new Order(new Customer(new Address("Pune")), BigDecimal.TEN)));

        System.out.println(0.1 + 0.2);                                          // double for money is wrong
        System.out.println(new BigDecimal("0.1").add(new BigDecimal("0.2")));

        Integer a = 127, b = 127, c = 1000, d = 1000;                            // boxed == only works inside the small cache
        System.out.println((a == b) + " " + (c == d));
    }
}
```

```output
unsafe: NullPointerException
safe: false
safe in Pune: true
0.30000000000000004
0.3
true false
```

What to *say*: "The original throws an NPE whenever a customer has no address, which shows up in production as random 500 errors. The fix makes the rule explicit and null-safe. Money should be `BigDecimal`, never `double`. I would also add tests for a missing address, the threshold boundary and another city."

## Practice snippets

Read each aloud and list issues before opening the answer.

````qa
Q: Review this: a Spring service. `@Service public class OrderService { @Autowired OrderRepository repo; @Autowired EmailClient email; @Transactional public void place(Order o) { repo.save(o); email.send(o.getCustomerEmail(), "Thanks"); this.audit(o); } @Transactional(propagation = REQUIRES_NEW) public void audit(Order o) { ... } }`
A: (1) Field injection: use constructor injection with final fields for testability. (2) The email call happens **inside the transaction**: if it is slow the DB connection is held, and if the transaction later rolls back the customer already got a "Thanks" email. Send it after commit (`@TransactionalEventListener(AFTER_COMMIT)`) or via an outbox. (3) `this.audit(o)` is **self-invocation**, so `REQUIRES_NEW` is ignored and audit joins the same transaction. Move `audit` to another bean. (4) No `rollbackFor` if a checked exception can occur. (5) Returns void with no validation or idempotency: a retry could create a duplicate order.

Q: Review this: `public class Cache { static Map<String, Object> data = new HashMap<>(); public static Object get(String k) { if (!data.containsKey(k)) { data.put(k, load(k)); } return data.get(k); } }`
A: (1) A shared `HashMap` accessed by many threads is not thread-safe: lost updates, corrupted state. Use `ConcurrentHashMap.computeIfAbsent`. (2) Check-then-act race even with a concurrent map. (3) **Unbounded growth** is a memory leak: add eviction (Caffeine with max size and TTL). (4) A static global makes testing hard; inject a cache component. (5) `Object` values lose type safety: use generics.

Q: Review this: `for (User u : userRepository.findAll()) { u.setOrders(orderRepository.findByUserId(u.getId())); }` returned from a REST controller.
A: (1) **N+1 queries**: one per user. Fetch with a join or `IN` query, or a DTO projection. (2) `findAll()` loads the whole table: paginate. (3) Returning JPA entities exposes internal fields and can trigger lazy-loading serialization errors: return DTOs. (4) No authorization on who may see all users' orders.

Q: Review this: `try { process(); } catch (Exception e) { e.printStackTrace(); } finally { return result; }`
A: (1) `printStackTrace` writes to stderr instead of the logger, with no context. (2) Catching `Exception` swallows everything including programming errors; catch specific ones and rethrow or translate with the cause. (3) `return` in `finally` overrides any exception, hiding failures completely. (4) The caller cannot tell success from failure: propagate or return an explicit result.
````

## Interview questions

````qa
Q: What do you look for when reviewing code?
A: In order: correctness (nulls, equality, money, edge cases), error handling and resource leaks, concurrency safety, security, performance (N+1, unbounded loads, loops with I/O), framework misuse (proxies, transactions, injection), then design and readability, and finally tests. I explain the production impact and give a concrete fix for each.

Q: How do you give review feedback to a teammate?
A: Be specific and kind: describe the problem and its impact, suggest a fix or ask a question, separate must-fix from suggestions, praise what is good, and discuss disagreements by reference to evidence or team standards rather than opinion.

Q: How do you fix nested ifs without null checks?
A: Use guard clauses with early returns, `Optional.ofNullable(...).map(...)` chains, `Objects.requireNonNull` at API boundaries and constant-first `equals`. Where nulls come from repeatedly, fix the source: return empty collections or `Optional`, or validate input at the edge.
````

## Knowledge check

````quiz
Q: What should you flag first when reviewing code?
- Naming style
+ Bugs and security issues, then performance, then design and readability
- Line length
- Comment density
E: Prioritise by production impact.

Q: What is wrong with `new BigDecimal(0.1)`?
- Nothing
+ It captures the imprecise double value; use `BigDecimal.valueOf(0.1)` or the String constructor
- It is slower
- It is deprecated
E: The double 0.1 is not exactly 0.1.

Q: A service sends an email inside a `@Transactional` method and the transaction later rolls back. What is the issue?
+ The customer already received an email for an order that does not exist; send after commit or via an outbox
- None
- The email is delayed
- The transaction is faster
E: Side effects that cannot roll back belong after the commit.
````

## Quick revision

- Order: bugs and security, then performance, then design. Issue, consequence, fix.
- Null chains, `==` on boxed values, `double` money, swallowed exceptions, shared mutable state, N+1, work inside transactions.
- Spring: constructor injection, self-invocation, entities in APIs, secrets in code.
- **Trap:** nitpicking style while missing a real defect.
