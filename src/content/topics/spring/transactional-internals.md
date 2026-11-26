---
id: transactional-internals
title: @Transactional internals, propagation and isolation
subject: spring
group: data
order: 1
level: Advanced
frequency: high
tags: transactional, propagation, isolation, rollback, acid, requires_new, nested, readonly, transaction manager, connection pool, hikaricp, threadlocal
summary: How a @Transactional method really runs (proxy, interceptor, thread-bound connection), every way it silently does nothing, propagation and isolation levels, and why long transactions exhaust connection pools.
---

## What it is and why it exists

A **transaction** groups several database operations so they all succeed or all fail (**ACID**: Atomicity, Consistency, Isolation, Durability). `@Transactional` lets you declare "run this method in a transaction" without writing `begin`/`commit`/`rollback` and without passing a `Connection` around.

## Internal working

```mermaid
sequenceDiagram
  participant Caller
  participant Proxy as Proxy (TransactionInterceptor)
  participant TM as PlatformTransactionManager
  participant TL as ThreadLocal resources
  participant Svc as Your method
  participant DB as Database
  Caller->>Proxy: placeOrder()
  Proxy->>TM: getTransaction(definition)
  TM->>DB: get Connection from pool, setAutoCommit(false)
  TM->>TL: bind Connection to current thread
  Proxy->>Svc: invoke
  Svc->>DB: repository calls reuse the thread-bound Connection
  alt returns normally
    Proxy->>TM: commit
  else RuntimeException or Error
    Proxy->>TM: rollback
  end
  TM->>TL: unbind and return Connection to pool
```

1. The **proxy** (see the Proxies topic) routes the call to `TransactionInterceptor`.
2. It asks the `PlatformTransactionManager` (`JpaTransactionManager` or `DataSourceTransactionManager`) to begin: a connection is taken from the pool, `autoCommit` is turned off.
3. The connection (and the Hibernate `Session`/persistence context) is **bound to the current thread** through `TransactionSynchronizationManager`, a set of `ThreadLocal`s. Every repository call in that thread finds and reuses the same connection, so they are in the same transaction without you passing anything.
4. On return: **commit**. On exception: **rollback**, decided by the rollback rules. The connection is cleared from the thread and returned to the pool.

Consequence: a transaction is **bound to a thread**. Work on another thread (`@Async`, `CompletableFuture`, a parallel stream) runs **outside** the transaction, on a different connection.

## Rollback rules

- By default Spring rolls back on **unchecked exceptions** (`RuntimeException`) and `Error`.
- **Checked exceptions do not roll back** unless you say so: `@Transactional(rollbackFor = Exception.class)`.
- If you catch the exception inside the method and do not rethrow, the interceptor sees a normal return and **commits**.

## Propagation: what happens when a transactional method calls another

| Propagation | Behaviour |
| --- | --- |
| `REQUIRED` (default) | Join the current transaction, or create one if none |
| `REQUIRES_NEW` | **Suspend** the current transaction and start an independent one (new connection). Commits or rolls back on its own |
| `NESTED` | A **savepoint** inside the current transaction; inner failure can roll back to the savepoint (needs JDBC savepoint support) |
| `SUPPORTS` | Join if one exists, otherwise run non-transactionally |
| `NOT_SUPPORTED` | Suspend the current transaction and run without one |
| `MANDATORY` | Must already be inside a transaction, else exception |
| `NEVER` | Must **not** be inside a transaction, else exception |

Typical uses: `REQUIRES_NEW` for **audit logging that must persist even if the main business transaction rolls back**; `NESTED` for optional steps whose failure shouldn't kill the whole unit.

> [!TRAP]
> With plain `REQUIRED`, an inner method that throws marks the **shared** transaction as *rollback-only*. If the outer method catches the exception and carries on, the commit at the end throws `UnexpectedRollbackException`. The transaction can't be "half committed".

## Isolation levels

Isolation controls how concurrent transactions see each other's changes, trading anomalies for concurrency.

| Level | Dirty read | Non-repeatable read | Phantom read |
| --- | --- | --- | --- |
| `READ_UNCOMMITTED` | possible | possible | possible |
| `READ_COMMITTED` | prevented | possible | possible |
| `REPEATABLE_READ` | prevented | prevented | possible in the SQL standard (not in MySQL InnoDB, which uses gap locks) |
| `SERIALIZABLE` | prevented | prevented | prevented |

Defaults depend on the database: PostgreSQL, Oracle and SQL Server default to **READ COMMITTED**; MySQL InnoDB defaults to **REPEATABLE READ**. Use `@Transactional(isolation = ...)` only when you understand the cost; for lost-update protection prefer **optimistic locking** (`@Version`) or `SELECT ... FOR UPDATE` on the specific rows.

## Every way it silently does nothing

1. **Self-invocation:** `this.otherTransactionalMethod()` bypasses the proxy.
2. **`private`/`final`/`static` methods**, or a non-Spring-managed object.
3. **Checked exception** thrown without `rollbackFor`.
4. **Exception swallowed** inside the method.
5. **Wrong thread:** `@Async` or a manually created thread.
6. **Called from `@PostConstruct`** (proxy not ready).
7. **Wrong annotation:** use Spring's `@Transactional` (or Jakarta's consistently), and on the implementation class or bean method.
8. **Multiple `DataSource`s** and the wrong transaction manager (specify `transactionManager`).

## Failure modes at scale

- **Long transactions** hold a pooled connection (HikariCP's default pool is **10**). A method that opens a transaction and then calls a slow HTTP service keeps the connection idle for the whole call. Under load all connections are held, new requests wait for `connectionTimeout` (30 s by default) and fail: **pool exhaustion**.
  - Keep transactions short: do remote calls *outside* the transaction; read, call, then write in a short transaction.
  - `REQUIRES_NEW` inside an outer transaction needs a **second** connection per request, so with a small pool it can deadlock the pool (all connections held by outer transactions waiting for inner ones).
- **Lock contention and DB deadlocks** from updating rows in different orders. Lock consistently, keep transactions short.
- **`readOnly = true`** is a hint: Hibernate skips dirty checking/flush and some drivers route to replicas. It does not forbid writes in all setups.
- **Publishing events/messages inside a transaction** can announce changes that later roll back: use `@TransactionalEventListener(phase = AFTER_COMMIT)` or the outbox pattern.

```java
@Service
class OrderService {
    private final OrderRepository orders;
    private final AuditService audit;
    OrderService(OrderRepository orders, AuditService audit) { this.orders = orders; this.audit = audit; }

    @Transactional(rollbackFor = Exception.class)
    public void placeOrder(OrderRequest req) throws PaymentException {
        orders.save(Order.from(req));
        audit.record("order placed");        // different bean, REQUIRES_NEW: survives a later rollback
        chargeCard(req);                     // throws a checked PaymentException: rollbackFor makes it roll back
    }
}

@Service
class AuditService {
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String event) { /* saved even if the caller rolls back */ }
}
```

## Interview questions

````qa
Q: Explain the internal working of @Transactional.
A: Spring wraps the bean in a proxy. A call goes to a `TransactionInterceptor` that asks the `PlatformTransactionManager` to begin a transaction: it gets a connection from the pool, disables auto-commit and binds the connection and persistence context to the current thread via ThreadLocals. The method runs and its repository calls reuse that connection. On normal return the interceptor commits; on a RuntimeException or Error (or per `rollbackFor`) it rolls back. Finally the connection is unbound and returned to the pool.

Q: Explain transaction propagation.
A: It defines what happens when a transactional method is called while a transaction already exists. REQUIRED joins or creates one; REQUIRES_NEW suspends the current and starts an independent one; NESTED uses a savepoint; SUPPORTS, NOT_SUPPORTED, MANDATORY and NEVER control whether a transaction is optional, suspended, required or forbidden.

Q: Why does @Transactional not roll back on a checked exception?
A: By default only RuntimeException and Error trigger rollback, following EJB conventions where checked exceptions are treated as recoverable business conditions. Use `rollbackFor = Exception.class` to include checked exceptions.

Q: Why might @Transactional not work?
A: The call is self-invocation, the method is private/final, the object is not a Spring bean, the exception is caught inside, a checked exception is thrown without `rollbackFor`, the work happens on another thread, it is called from `@PostConstruct`, or the wrong transaction manager is used.

Q: What does REQUIRES_NEW do and what is the risk?
A: It suspends the existing transaction and runs the method in a new, independent transaction on a new connection, which commits independently. The risk is needing two connections per request, which can exhaust a small pool and cause a pool-level deadlock, plus the inner commit is not undone if the outer rolls back.

Q: What are isolation levels and which is the default?
A: They define which concurrency anomalies (dirty reads, non-repeatable reads, phantoms) are allowed. READ_UNCOMMITTED, READ_COMMITTED, REPEATABLE_READ, SERIALIZABLE trade consistency for throughput. The default is the database's default: READ COMMITTED for PostgreSQL, Oracle and SQL Server, REPEATABLE READ for MySQL InnoDB.

Q: What does `readOnly = true` do?
A: It signals read-only intent: Hibernate can skip dirty checking and flushing, and the driver or routing data source may use a replica. It is an optimisation hint, not a guaranteed write block.

Q: What happens if you call an external HTTP service inside a transaction?
A: The transaction and its DB connection stay open during the remote call. Under load many slow calls hold all pooled connections and the application starves. Do the remote call outside the transaction or restructure around events.

Q: What is UnexpectedRollbackException?
A: Thrown when an outer transaction tries to commit but an inner participating method had already marked the shared transaction rollback-only (it threw), typically because the outer code caught the exception and continued.

Q: How do you handle lost updates?
A: Optimistic locking with a `@Version` column (the update fails if the row changed), pessimistic row locks (`SELECT ... FOR UPDATE`), or atomic SQL updates (`SET stock = stock - ? WHERE stock >= ?`), rather than just raising the isolation level.
````

## Knowledge check

````quiz
Q: A `@Transactional` method throws a checked `IOException`. With default settings the transaction:
- Rolls back
+ Commits
- Is suspended
- Throws `IllegalStateException`
E: Only unchecked exceptions and errors roll back by default.

Q: Where does Spring keep the current transaction's connection so repositories can find it?
- In a static field
- In the HTTP session
+ In ThreadLocal resources bound to the current thread
- In the Hibernate L2 cache
E: That is why work on another thread is not part of the transaction.

Q: Which pairing correctly describes REQUIRES_NEW?
- Joins the existing transaction
+ Suspends the existing transaction and starts an independent one
- Runs without a transaction
- Creates a savepoint
E: NESTED uses a savepoint; REQUIRES_NEW uses a separate transaction and connection.
````

## Quick revision

- Proxy, `TransactionInterceptor`, transaction manager, connection bound to the thread (ThreadLocal).
- Rollback on `RuntimeException`/`Error` only, unless `rollbackFor`. Swallowed exception means commit.
- Propagation: REQUIRED, REQUIRES_NEW (new connection), NESTED (savepoint), SUPPORTS, NOT_SUPPORTED, MANDATORY, NEVER.
- Silent failures: self-invocation, private, wrong thread, swallowed exception, checked exception.
- Scale: short transactions; no remote calls inside; `REQUIRES_NEW` can exhaust the pool.
- **Trap:** `@Async` inside a transaction runs outside it.
