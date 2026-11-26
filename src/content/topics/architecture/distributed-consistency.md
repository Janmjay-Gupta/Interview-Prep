---
id: distributed-consistency
title: Distributed consistency: idempotency, saga and outbox
subject: architecture
group: distributed
order: 1
level: Advanced
frequency: high
tags: idempotency, idempotency key, saga, compensation, outbox, dual write, eventual consistency, two-phase commit, payment failure, exactly once, reconciliation
summary: How to keep data correct across services without distributed transactions: make operations idempotent, coordinate multi-step flows with sagas and compensations, and publish events reliably with the outbox pattern.
---

## What it is and why it exists

With database-per-service, one business action (place an order) touches several databases. A classic **two-phase commit (2PC)** across them blocks participants while a coordinator decides, is poorly supported across REST and Kafka, and makes availability worse. Microservices instead accept **eventual consistency** and use three ideas together:

1. **Idempotency:** doing an operation twice has the same effect as once, so retries are safe.
2. **Saga:** a sequence of local transactions, each with a **compensating action** that undoes it if a later step fails.
3. **Outbox:** record the event in the same local transaction as the data change, and publish it afterwards, so the database and the message broker never disagree.

## Idempotency

**Idempotent** means repeating the call leaves the system in the same state as calling it once. In HTTP: `GET`, `PUT`, `DELETE` are idempotent by definition; `POST` is not. A retry after a timeout is the danger: the first request may have succeeded, so a naive retry charges the customer twice.

**Make POST safe with an idempotency key:** the client generates a unique key per logical operation and sends it in a header. The server stores `key -> result` (with a unique constraint) and, on a repeat, returns the stored result instead of redoing the work.

```java title="IdempotencyDemo.java" run
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

public class IdempotencyDemo {
    static final ConcurrentHashMap<String, String> results = new ConcurrentHashMap<>();
    static final AtomicInteger charges = new AtomicInteger();

    static String charge(String idempotencyKey, int amount) {
        // computeIfAbsent is atomic: concurrent duplicates execute the body once
        return results.computeIfAbsent(idempotencyKey, k -> "txn-" + charges.incrementAndGet() + " amount=" + amount);
    }

    public static void main(String[] args) {
        System.out.println(charge("order-42", 500));
        System.out.println(charge("order-42", 500));      // client retry after a timeout: same result, no second charge
        System.out.println(charge("order-43", 120));
        System.out.println("actual charges: " + charges.get());
    }
}
```

```output
txn-1 amount=500
txn-1 amount=500
txn-2 amount=120
actual charges: 2
```

In a database: a table with a **unique constraint on the key**, inserted in the same transaction as the side effect. Handle the in-flight case (a duplicate arrives while the first is still running) by returning 409/"processing" or waiting. Expire keys after a window (for example 24 hours). Also store a hash of the request so the same key with a different body is rejected.

**Idempotent consumers:** message brokers deliver **at-least-once**, so consumers must tolerate duplicates: keep a `processed_event(event_id UNIQUE)` table and insert it in the same transaction as the business change, or make the operation naturally idempotent (`SET status = 'PAID'`).

## Saga

```mermaid
sequenceDiagram
  participant O as Order service
  participant I as Inventory
  participant P as Payment
  O->>O: create order PENDING
  O->>I: reserve stock
  I-->>O: reserved
  O->>P: charge
  P-->>O: FAILED
  O->>I: compensate: release stock
  O->>O: order PAYMENT_FAILED
```

- **Choreography:** services react to each other's events with no central controller. Simple for 2 to 3 steps; the flow becomes invisible and hard to change as it grows.
- **Orchestration:** a coordinator (an orchestrator service or workflow engine such as Camunda or Temporal) tells each participant what to do and tracks state. More explicit and debuggable for longer flows; the orchestrator is a component to run and keep available.
- **Compensations** are *semantic* undo (release reservation, refund), not database rollback, and must themselves be idempotent and retried until they succeed. Some steps cannot be undone (an email sent), so order steps so irreversible ones come last.

```java title="SagaDemo.java" run
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;

public class SagaDemo {
    interface Step { String name(); boolean run(); void compensate(); }

    record Simple(String name, boolean succeeds) implements Step {
        public boolean run() { System.out.println(name + ": " + (succeeds ? "done" : "FAILED")); return succeeds; }
        public void compensate() { System.out.println("compensate " + name); }
    }

    public static void main(String[] args) {
        List<Step> steps = List.of(new Simple("reserve stock", true), new Simple("charge card", false), new Simple("ship order", true));
        Deque<Step> completed = new ArrayDeque<>();
        boolean ok = true;
        for (Step s : steps) {
            if (s.run()) completed.push(s);
            else { ok = false; break; }
        }
        while (!ok && !completed.isEmpty()) completed.pop().compensate();      // reverse order
        System.out.println("order status: " + (ok ? "CONFIRMED" : "CANCELLED"));
    }
}
```

```output
reserve stock: done
charge card: FAILED
compensate reserve stock
order status: CANCELLED
```

## Outbox: reliable event publishing

The **dual-write bug:** `repo.save(order); kafka.send(event);` If the DB commit succeeds but the send fails (or the app crashes between), the world never learns about the order. Reversing the order has the opposite bug.

```mermaid
flowchart LR
  S["Service"] -->|"one local transaction"| DB[("DB: orders + outbox table")]
  DB --> R["Relay: poller or CDC (Debezium)"]
  R --> K["Kafka topic"]
  K --> C["Consumers (idempotent)"]
```

Write the business row **and** an `outbox` row in **one local transaction**. A separate relay (a polling job, or **change data capture** such as Debezium reading the DB log) publishes outbox rows to the broker and marks them sent. Delivery becomes **at-least-once**, so consumers must be idempotent. Costs: extra table, relay latency, ordering care (key by aggregate id).

## Real-world: payment fails during registration

For a flow of personal details, address and payment, model an explicit **application status** rather than a single request: `DETAILS_SAVED`, `PENDING_PAYMENT`, `ACTIVE`, `PAYMENT_FAILED`.

- Save details as soon as they are valid (status `PENDING_PAYMENT`). If payment fails, set `PAYMENT_FAILED`, return a stable error code and whether it is retryable, and let the user retry **against the same application** using an idempotency key so they are never charged twice.
- Notify via an event to a notification service (email/SMS) and show the status in the UI.
- **Will you keep their data forever? No.** Apply a **retention policy**: purge or anonymise incomplete applications after N days (and tell the user), for privacy and storage reasons. Keep only what you need and have a legal basis for.
- If a payment *timeout* leaves the outcome unknown: never blindly retry; query the provider by idempotency key, rely on webhooks, and run a **reconciliation** job that compares provider records with your ledger.
- Does a failure of the payment service impact the personal-details and address services? Not if they are decoupled: they already committed their own local data. Compensation applies only to steps that must be undone.

## Interview questions

````qa
Q: What is idempotency and what are idempotent REST calls?
A: An operation is idempotent if repeating it leaves the same final state as performing it once. In HTTP, GET, PUT, DELETE (and HEAD, OPTIONS) are idempotent by definition; POST is not. Idempotency matters because clients and brokers retry after timeouts, so duplicates must not cause double charges or double orders.

Q: How do you make a POST endpoint idempotent?
A: Require a client-generated idempotency key, store it with a unique constraint along with the response in the same transaction as the side effect, return the stored response for repeats, handle in-flight duplicates, validate that the request body matches, and expire keys after a retention window.

Q: What is the saga pattern?
A: A way to maintain consistency across services without distributed transactions: a sequence of local transactions where each step has a compensating action that is executed in reverse order if a later step fails. It can be choreographed through events or orchestrated by a coordinator.

Q: Choreography vs orchestration?
A: Choreography is decentralised: services publish and react to events; simple but the overall flow is implicit. Orchestration uses a central coordinator that drives steps and tracks state; more visible and manageable for complex flows but adds a component and some coupling to it.

Q: What is the outbox pattern and what problem does it solve?
A: It solves the dual-write problem. The service writes its data change and an event record to an outbox table in one local transaction; a relay (polling or CDC) publishes the events to the broker afterwards. This guarantees that an event is published if and only if the data change was committed, with at-least-once delivery.

Q: Why not use two-phase commit across microservices?
A: It requires a blocking coordinator and all participants to support XA, reduces availability and throughput, is not available for most message brokers and REST calls, and creates tight coupling. Sagas with eventual consistency scale better.

Q: What if the payment succeeded at the provider but our service crashed before saving the result?
A: Use the provider's idempotency key and webhook notifications, and run a reconciliation job that compares provider transactions with our ledger and repairs order state. Never assume a timeout means failure.

Q: Exactly-once delivery: is it possible?
A: Not end to end across independent systems. In practice you get at-least-once delivery plus idempotent processing, which gives exactly-once effects. Kafka offers exactly-once semantics within Kafka (idempotent producer plus transactions), not across your database and external APIs.

Q: What if two different people with the same name try to register?
A: A name is not an identity. Create a surrogate id (UUID) for every account and deduplicate on verified unique attributes such as email, phone or a national id, enforced by a unique constraint so concurrent registrations cannot both succeed, rather than check-then-insert in code.
````

## Knowledge check

````quiz
Q: A client retries `POST /payments` after a timeout. How do you avoid charging twice?
- Disable retries
+ Use an idempotency key stored with a unique constraint and return the stored result
- Use a longer timeout only
- Switch to GET
E: The server recognises the repeated key and does not re-execute the charge.

Q: What does the outbox pattern guarantee?
+ A event is published if and only if the data change committed (at-least-once)
- Exactly-once delivery to every consumer
- No need for idempotent consumers
- Distributed ACID transactions
E: It fixes the dual write, but consumers still see duplicates.

Q: In a saga, what is a compensating transaction?
- A database rollback of all services
+ A business-level action that semantically undoes an earlier completed step
- A retry of the failed step
- A distributed lock
E: Earlier steps already committed locally, so they are undone by new actions such as a refund.
````

## Quick revision

- No 2PC across services: use idempotency + saga + outbox.
- Idempotency key with unique constraint; idempotent consumers via processed-event table.
- Saga: local transactions with compensations in reverse; orchestration vs choreography.
- Outbox: data + event in one local transaction, then relay (polling/CDC); at-least-once.
- Payment failure: status model, retry with idempotency key, retention TTL, reconciliation.
- **Trap:** a timeout is not a failure; the operation may have succeeded.
