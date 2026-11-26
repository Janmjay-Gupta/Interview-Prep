---
id: order-inventory-payment
title: Reference design: order, inventory and payment with failure handling
subject: design
group: scenarios
order: 1
level: Advanced
frequency: high
tags: order system, inventory, payment, saga, outbox, idempotency, overselling, flash sale, reservation, reconciliation, kafka, redis
summary: One complete design to learn deeply: the happy path, atomic stock reservation, payment with idempotency, every failure path, and the follow-up scenarios interviewers add.
---

## Scope and requirements

**Functional:** place an order, reserve stock, take payment, confirm or cancel, refund. **Non-functional and invariants:** never oversell, never double charge, tolerate any single service being down, handle flash-sale spikes, auditable money trail.

## Architecture

```mermaid
flowchart TB
  CL["Client<br/>POST /orders + Idempotency-Key"] --> GW["API Gateway<br/>auth, rate limit"]
  GW --> OS["Order Service"]
  OS --> ODB[("Orders DB<br/>orders + outbox")]
  ODB --> RELAY["Outbox relay / CDC"]
  RELAY --> K[["Kafka: events keyed by orderId"]]
  K --> IS["Inventory Service<br/>(stock DB, Redis for hot SKUs)"]
  K --> PS["Payment Service<br/>(ledger DB, provider client)"]
  K --> NS["Notification Service"]
  IS --> K
  PS --> K
  PS --> PP["Payment provider<br/>(webhooks + status API)"]
```

Each service owns its database. Services coordinate through **events** keyed by `orderId` (so one order's events stay in sequence). The Order Service orchestrates the **saga**.

## Happy path

1. Client sends `POST /orders` with an **Idempotency-Key**. Order Service saves the order as `PENDING` and an `OrderCreated` row in the **outbox** in the **same local transaction**; the relay publishes it.
2. Inventory **reserves** stock with a TTL (a reservation, not a final decrement) and emits `StockReserved` or `StockRejected`.
3. Payment authorises at the provider (passing its own idempotency key), writes a **ledger** entry and emits `PaymentSucceeded` or `PaymentFailed`.
4. Order moves to `CONFIRMED`; Inventory commits the reservation; Notification informs the user.

## The hard part: never oversell

Check-then-update (`if stock >= q then stock = stock - q`) is a race: two requests both see stock 1. Make the check and the change **one atomic step**:

```sql
UPDATE stock SET available = available - :q WHERE sku = :sku AND available >= :q;
-- 1 row updated = reserved, 0 rows = out of stock
```

or optimistic locking with a `@Version` column and retry. `SELECT ... FOR UPDATE` is correct but serialises all buyers of a hot SKU. For **flash sales** keep the counter in Redis (atomic `DECR` or a Lua script) and reconcile to the database asynchronously.

```java title="InventoryDemo.java" run
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

public class InventoryDemo {
    static final AtomicInteger stock = new AtomicInteger(5);

    // atomic check-and-decrement: a compare-and-swap loop, the in-memory analogue of
    // UPDATE ... SET available = available - q WHERE available >= q
    static boolean reserve(int qty) {
        while (true) {
            int current = stock.get();
            if (current < qty) return false;
            if (stock.compareAndSet(current, current - qty)) return true;
        }
    }

    public static void main(String[] args) throws Exception {
        AtomicInteger reserved = new AtomicInteger();
        ExecutorService pool = Executors.newFixedThreadPool(8);
        for (int i = 0; i < 20; i++) pool.submit(() -> { if (reserve(1)) reserved.incrementAndGet(); });
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("reserved: " + reserved.get() + ", rejected: " + (20 - reserved.get()) + ", remaining stock: " + stock.get());
    }
}
```

```output
reserved: 5, rejected: 15, remaining stock: 0
```

Twenty concurrent buyers, five units: exactly five succeed. A plain `if (stock > 0) stock--` would sometimes sell more.

## Design decisions to defend

| Decision | Choice | Why and what it costs |
| --- | --- | --- |
| Cross-service consistency | Saga, not 2PC | Stays available; eventually consistent; every step needs a compensation |
| Orchestration vs choreography | Orchestrator in Order Service | Flow is visible and debuggable; one more component to keep correct |
| Event publishing | Transactional outbox | Avoids the dual-write bug; adds a table and relay latency |
| Delivery | At-least-once + idempotent consumers | Exactly-once across services is impractical |
| Stock | Atomic conditional update; Redis for hot SKUs | Fast and correct; reconciliation needed for Redis |
| Money | `BigDecimal`/minor units, append-only ledger | Audit trail; refunds are new entries, never edits |
| Unknown payment result | Query provider, rely on webhook, reconcile | A blind retry after a timeout is how customers are charged twice |

## Failure matrix

| What fails | Result and handling |
| --- | --- |
| Payment declined | `PaymentFailed` event, release reservation, order `PAYMENT_FAILED`, user can retry the same order |
| Reservation never confirmed | TTL job releases the stock |
| Duplicate event delivered | Processed-events table makes the consumer skip it |
| Inventory down during checkout | Order stays `PENDING`; events wait in Kafka; if called synchronously, timeout + circuit breaker + clear "try later" response |
| Provider charged but our service crashed | Provider idempotency key, webhook and a reconciliation job repair the order |
| Events arrive out of order | Partition by `orderId`; consumers validate state transitions and reject illegal ones |
| Price changed between cart and order | Snapshot price and currency on the order line when placed |

## Interview questions

````qa
Q: A user clicks Pay twice. What happens?
A: Both requests carry the same Idempotency-Key. The server stores the key with a unique constraint and returns the stored result for the second request, so only one charge occurs. The UI also disables the button or uses `exhaustMap` to ignore duplicate clicks.

Q: The payment provider charged the card but our service crashed before saving the result. How do you recover?
A: Payments are created with an idempotency key, so a retry cannot double charge. The provider's webhook delivers the final status, and a reconciliation job periodically compares provider transactions with our ledger and moves orders to the correct state, issuing a refund if the order was already cancelled.

Q: What happens if the inventory service is down?
A: With event-driven flow the order stays PENDING and the event waits in Kafka until inventory recovers; customers see "processing". If checkout needs an immediate answer, call inventory synchronously with a short timeout, retry with backoff and a circuit breaker, and return a clear temporary-failure response instead of hanging.

Q: How do you handle a 100x traffic spike such as a flash sale?
A: Rate limit at the gateway, put a virtual waiting room or queue in front of order intake, scale stateless services, keep hot stock counters in Redis with atomic operations, protect the database behind queues and bounded pools, and shed or degrade non-essential work. Reconcile Redis stock to the database afterwards.

Q: How do you ensure events for one order are processed in order?
A: Key Kafka messages by orderId so they land in one partition, process a partition sequentially, and have consumers check that each state transition is valid for the current order state.

Q: The database becomes the bottleneck. What do you do?
A: First fix queries and indexes, batch writes and cache reads; then add read replicas and a CQRS read model for order history; archive old orders; and finally partition or shard by customer or order id while handling hot keys and cross-shard operations.

Q: How do you process a refund?
A: Create a new refund transaction and ledger entry through the provider with its own idempotency key, never edit or delete the original payment, update the order status and emit an event so inventory can restock if appropriate.

Q: How would you know the system is healthy in production?
A: Propagate a correlation id through all services and use distributed tracing; dashboards for orders per minute, payment failure rate, p99 latency, error rate and Kafka consumer lag; alerts on stuck PENDING orders and reconciliation mismatches.
````

## Knowledge check

````quiz
Q: Which approach correctly prevents overselling under concurrency?
- Read the stock, then update it in a second statement
+ A single conditional update: `SET available = available - q WHERE available >= q`
- Caching the stock in a static variable
- Retrying on error
E: The check and the decrement must be atomic.

Q: A payment call times out. What is the safest next step?
- Retry immediately without a key
- Assume it failed and cancel
+ Query the provider using the idempotency key or wait for the webhook, then reconcile
- Charge again
E: A timeout does not tell you whether the charge happened.

Q: Why key Kafka events by orderId?
+ To keep one order's events in sequence within a partition
- To increase partition count
- To avoid duplicates
- To encrypt messages
E: Ordering exists only within a partition.
````

## Quick revision

- Services own data; events keyed by orderId; outbox for publishing; saga with compensations.
- Atomic conditional update (or Redis for hot SKUs); reservations with TTL.
- Idempotency keys everywhere; consumers idempotent; reconcile with the provider.
- Learn the failure matrix and the ten follow-ups.
- **Trap:** retrying a timed-out payment without an idempotency key.
