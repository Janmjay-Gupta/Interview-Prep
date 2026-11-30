---
id: sql-transactions-isolation
title: Transactions, isolation levels, phantom reads and locking
subject: sql
group: transactions
order: 1
level: Advanced
frequency: high
tags: acid, isolation level, phantom read, non-repeatable read, dirty read, mvcc, write skew, lost update, optimistic locking, pessimistic locking, select for update, deadlock
summary: ACID with a failure example for each letter, the three read anomalies (including phantom reads) with a timeline, how MVCC delivers isolation, and how to prevent lost updates with optimistic and pessimistic locking.
---

## What it is and why it exists

A **transaction** is a group of statements that behave as one unit. **ACID** describes the guarantees:

| Letter | Meaning | What breaks without it |
| --- | --- | --- |
| **Atomicity** | All statements apply, or none | Money debited but never credited after a crash |
| **Consistency** | Constraints and invariants hold before and after | Negative balance, orphan foreign key |
| **Isolation** | Concurrent transactions do not see each other's half-finished work | Reports reading partial transfers |
| **Durability** | Once committed, it survives a crash (write-ahead log) | Committed order vanishing after power loss |

Isolation is the expensive one, which is why it comes in **levels**.

## The read anomalies

| Anomaly | What you see |
| --- | --- |
| **Dirty read** | Reading data another transaction has not committed (and may roll back) |
| **Non-repeatable read** | Reading the **same row** twice and getting **different values**, because another transaction updated and committed in between |
| **Phantom read** | Running the **same query** twice and getting **different rows** (new or missing), because another transaction inserted or deleted rows matching your filter and committed |
| **Lost update** | Two transactions read the same value, both compute and write; one overwrites the other |
| **Write skew** | Two transactions each read overlapping data and update *different* rows in a way that together breaks an invariant (two on-call doctors both go off duty) |

```mermaid
sequenceDiagram
  participant A as Transaction A
  participant DB as Database
  participant B as Transaction B
  A->>DB: SELECT COUNT(*) FROM orders WHERE status = 'NEW'
  DB-->>A: 5
  B->>DB: INSERT order (status = 'NEW')
  B->>DB: COMMIT
  A->>DB: SELECT COUNT(*) FROM orders WHERE status = 'NEW'
  DB-->>A: 6 (a phantom row appeared)
```

The difference between the last two: a non-repeatable read is about a row you **already read** changing; a phantom is about the **set of rows** matching a condition changing.

## Isolation levels (SQL standard)

| Level | Dirty read | Non-repeatable read | Phantom read |
| --- | --- | --- | --- |
| READ UNCOMMITTED | possible | possible | possible |
| READ COMMITTED | prevented | possible | possible |
| REPEATABLE READ | prevented | prevented | possible in the standard |
| SERIALIZABLE | prevented | prevented | prevented |

Real engines differ from the table, which is a classic follow-up:

- **PostgreSQL:** default READ COMMITTED (each *statement* sees a fresh snapshot). Its REPEATABLE READ uses a transaction-wide snapshot and in practice prevents phantoms for reads; SERIALIZABLE adds detection of write skew and can abort a transaction with a serialization failure you must retry.
- **MySQL InnoDB:** default REPEATABLE READ. Plain `SELECT`s read a consistent snapshot, and **gap/next-key locks** protect ranges for locking reads and writes, which limits phantoms. READ UNCOMMITTED is rarely useful.
- **Oracle and SQL Server:** default READ COMMITTED.

## Internal working: MVCC and locks

Most modern engines use **MVCC** (multi-version concurrency control): an update does not overwrite a row in place for readers; it creates a **new version** and keeps the old one (in undo logs or tuple versions). A reader gets a **snapshot** and reads the versions visible to it, so **readers do not block writers and writers do not block readers**. Writers still conflict with other writers on the same row, using **row locks**. Stricter isolation levels widen the snapshot (per transaction instead of per statement) or add range locks and conflict detection.

## Preventing lost updates in practice

```sql
-- BROKEN: read, compute in the app, write back
SELECT stock FROM item WHERE id = 7;          -- 5
UPDATE item SET stock = 4 WHERE id = 7;       -- overwrites a concurrent change

-- 1. Atomic update (best when possible)
UPDATE item SET stock = stock - 1 WHERE id = 7 AND stock >= 1;

-- 2. Optimistic locking: a version column
UPDATE item SET stock = 4, version = version + 1 WHERE id = 7 AND version = 12;
-- 0 rows updated means someone else changed it: retry or report a conflict

-- 3. Pessimistic locking: lock the row until commit
SELECT stock FROM item WHERE id = 7 FOR UPDATE;
```

- **Optimistic** (JPA `@Version`): assumes conflicts are rare, no lock held, fails fast on conflict. Best for web apps and low contention.
- **Pessimistic** (`SELECT ... FOR UPDATE`): blocks others, safe under high contention, but risks waiting and **deadlocks**. `FOR UPDATE SKIP LOCKED` is the standard trick for job queues.
- **Database deadlock:** two transactions each hold a lock the other needs. The engine detects the cycle and aborts one; the application must **retry**. Prevent with consistent lock ordering and short transactions.

> [!TRAP]
> Raising the isolation level is not the default fix for a race. It adds locking cost and retries. A single atomic `UPDATE ... WHERE stock >= 1` or optimistic versioning usually solves lost updates more cheaply and more clearly.

## Interview questions

````qa
Q: What are phantom reads?
A: A phantom read happens when a transaction runs the same query twice and the second time sees different rows, because another transaction inserted or deleted rows matching the filter and committed in between. It differs from a non-repeatable read, where the same existing row changes value. Preventing it needs SERIALIZABLE in the SQL standard, or range locking and snapshot mechanisms depending on the engine.

Q: Explain the isolation levels and the anomalies they prevent.
A: READ UNCOMMITTED allows dirty reads; READ COMMITTED prevents dirty reads; REPEATABLE READ also prevents non-repeatable reads; SERIALIZABLE also prevents phantoms and behaves as if transactions ran one at a time. Real databases deviate: for example PostgreSQL's REPEATABLE READ uses a snapshot and prevents phantoms, and InnoDB uses next-key locks.

Q: What are ACID properties?
A: Atomicity (all or nothing), Consistency (invariants preserved), Isolation (concurrent transactions do not interfere) and Durability (committed data survives crashes, via write-ahead logging).

Q: How does MVCC work?
A: Each write creates a new row version while old versions remain for readers. Transactions read from a snapshot, so readers do not block writers and vice versa. Old versions are cleaned up later (vacuum or purge).

Q: Optimistic vs pessimistic locking?
A: Optimistic locking does not lock; it detects conflicts at write time using a version or timestamp and retries on failure, good for low contention. Pessimistic locking locks rows with SELECT ... FOR UPDATE to prevent conflicts, good under high contention but it can block and deadlock.

Q: How do you prevent lost updates?
A: Use an atomic update statement, optimistic locking with a version column, or pessimistic row locks. Do not read-modify-write in application code without protection.

Q: What is write skew?
A: Two concurrent transactions read overlapping data, then update different rows such that the combined result violates an invariant, even though neither alone did. Snapshot isolation allows it; SERIALIZABLE (or explicit locking on the checked rows) prevents it.

Q: What is a deadlock in a database and how is it handled?
A: Transactions wait on each other's locks in a cycle. The DB detects it and aborts one as the victim, which the application should retry. Reduce them with consistent access order, short transactions and appropriate indexes (so fewer rows are locked).

Q: Which isolation level does your database use by default and does it matter?
A: PostgreSQL, Oracle and SQL Server default to READ COMMITTED; MySQL InnoDB to REPEATABLE READ. It matters for reports and multi-step logic, because READ COMMITTED allows non-repeatable reads between statements.
````

## Knowledge check

````quiz
Q: A transaction counts `status='NEW'` rows twice and gets 5 then 6 because another transaction inserted and committed a matching row. This is a:
- Dirty read
- Non-repeatable read
+ Phantom read
- Lost update
E: The set of rows matching the predicate changed.

Q: Which is the cheapest correct fix for two buyers overselling stock?
- Use SERIALIZABLE everywhere
- Read the stock then write it from the app
+ `UPDATE item SET stock = stock - 1 WHERE id = ? AND stock >= 1`
- Add an index on stock
E: One atomic conditional update removes the race.

Q: In MVCC, what do readers and writers do?
+ Readers use snapshots so they do not block writers, and writers do not block readers
- Readers lock the table
- Writers overwrite rows in place for everyone
- Both always wait
E: Row versions let each transaction see a consistent snapshot.
````

## Quick revision

- ACID. Anomalies: dirty, non-repeatable (same row changes), phantom (set of rows changes), lost update, write skew.
- Levels: READ UNCOMMITTED < READ COMMITTED < REPEATABLE READ < SERIALIZABLE; engines differ (PG vs InnoDB).
- MVCC: row versions and snapshots; row locks for writer conflicts.
- Lost updates: atomic update, `@Version`, `FOR UPDATE`; retry deadlocks and serialization failures.
- **Trap:** "REPEATABLE READ always allows phantoms" is only true of the standard, not every engine.
