---
id: design-framework
title: A framework for any "design X and scale it" question
subject: design
group: approach
order: 1
level: Advanced
frequency: high
tags: system design, requirements, capacity estimation, cap theorem, trade-offs, scaling, caching, partitioning, round 3, design choices
summary: The eight-step structure to use for orders, inventory, payments or any live design question, how to size a system quickly, and how to defend design choices with trade-offs.
---

## What Round 3 really tests

Reports describe EPAM's later rounds as discussions of **design choices** in your project, a live "design an order/inventory/payment system and scale it" question, many follow-ups ("what if this fails?"), and sometimes code review. It is not a whiteboard algorithm test. They grade three things:

1. Do you **clarify requirements** before drawing?
2. Do you **name trade-offs** without being asked?
3. Do you think about **failure first**, not just the happy path?

## The eight steps (say them aloud)

```mermaid
flowchart LR
  A["1 Requirements<br/>functional + non-functional"] --> B["2 Numbers<br/>RPS, data, read/write ratio"]
  B --> C["3 API + data model<br/>entities, statuses, unique ids"]
  C --> D["4 Architecture<br/>services, ownership, sync vs events"]
  D --> E["5 The hard part<br/>consistency and concurrency"]
  E --> F["6 Failure handling<br/>timeouts, retries, idempotency, compensation"]
  F --> G["7 Scaling<br/>stateless, cache, replicas, partitions, queues"]
  G --> H["8 Observe + trade-offs<br/>tracing, alerts, what we gave up"]
```

1. **Requirements.** Functional (place, cancel, refund) and non-functional: peak load, latency target, availability, and the invariants: *can we ever oversell? ever double charge?* Ask; do not assume.
2. **Numbers.** Quick capacity math decides everything else (see below).
3. **API and data model.** Key endpoints, entities, **status fields**, unique business keys.
4. **Architecture.** Which service owns which data; what is synchronous and what is event-driven.
5. **The hard part.** Usually consistency and concurrency (stock, money).
6. **Failure handling.** Timeouts, retries with backoff, idempotency, compensation, dead letters, reconciliation.
7. **Scaling.** Stateless horizontal scale, caching, read replicas, partitioning, queues for spikes.
8. **Observability and trade-offs.** Correlation ids, tracing, dashboards, alerts, and an explicit "what we gave up".

## Quick capacity maths

- 1 day = 86,400 s. **10 million orders/day is about 115 per second on average**; peaks are typically 5 to 10 times the average, so design for roughly 600 to 1,200 per second.
- Read:write ratio drives caching and replicas. A product catalogue is read-heavy (cache); order placement is write-heavy (partition, queue).
- Storage: rows per day x bytes per row x retention. 10M orders x 1 KB x 365 days is about 3.6 TB a year, so plan archiving and partitioning.
- **State your assumptions out loud**; the interviewer cares about reasoning, not precision.

## Consistency, availability and CAP

During a **network partition** a system must choose **consistency** (refuse some requests to stay correct) or **availability** (answer, possibly with stale data). It is not a menu of three: partitions happen, so the real choice is C or A *during* a partition.

- **Money and stock:** prefer consistency on the write path (strong guarantees inside one service's database), accept eventual consistency *between* services via events.
- **Catalogue and recommendations:** prefer availability and caching; stale is fine.

## Scaling toolbox, and why designs break

| Technique | Helps | Breaks when |
| --- | --- | --- |
| Stateless services + load balancer | CPU/throughput | State sits in memory or sessions are sticky |
| Caching (Redis, CDN) | Read latency, DB load | Invalidation bugs, cache stampede on expiry, stale prices |
| Read replicas | Read throughput | Replication lag: read-your-writes violated |
| Sharding / partitioning | Write throughput, data size | Hot keys, cross-shard transactions, re-sharding pain |
| Queues / async | Spikes, decoupling | Unbounded backlog, ordering, duplicates, hidden latency |
| Single DB write primary | Simplicity | It becomes the ceiling: index, batch, then partition |

## Defending design choices (the "why X not Y" drill)

For every choice in your project and in the design, be able to say: *the options, why this one, what it costs, what would make me change my mind.* Example: "Kafka over REST between Order and Inventory: decouples availability and absorbs spikes. We pay with eventual consistency and duplicate handling, so consumers are idempotent. If we needed an immediate answer for checkout we would call Inventory synchronously with a timeout and circuit breaker."

## Interview questions

````qa
Q: How do you approach a "design an order management system and scale it" question?
A: Clarify functional and non-functional requirements and invariants (no overselling, no double charge), estimate load, define the API and data model with explicit order statuses, propose services with clear data ownership and event flows, then spend most time on the hard parts: concurrency on stock, idempotent payments and a saga for failures. Then cover scaling (stateless services, caching, replicas, partitioning, queues), observability and the trade-offs.

Q: How would you scale it from 100 to 10,000 orders per second?
A: Make services stateless and autoscale them, put a gateway with rate limiting in front, queue order intake so spikes are absorbed, cache read-heavy data, move hot counters such as flash-sale stock to Redis with atomic operations and reconcile to the database, add read replicas for queries and a CQRS read model for order history, partition data by customer or order id, and add indexes and batching before sharding.

Q: What is the CAP theorem and how does it affect your design?
A: In the presence of a network partition you must choose between consistency and availability. For money and stock I choose consistency within a service's own database and accept eventual consistency between services; for catalogue or recommendations I favour availability with caching.

Q: What are the biggest reasons a design breaks at scale?
A: A single write database as the ceiling, synchronous chains that cascade failures, unbounded queues or retries, hot keys in caches or partitions, cache stampedes, replication lag causing stale reads, and missing idempotency so retries duplicate effects.

Q: How do you estimate a feature as a senior developer?
A: Break it into tasks, identify unknowns and risks, estimate each with a range (best, likely, worst), add time for testing, review, deployment and integration, include a contingency buffer proportional to uncertainty, state assumptions, and re-estimate as risks are resolved. Offer options (reduced scope or phased delivery) rather than a single number.

Q: What do you do when you are asked a design question you have never seen?
A: Slow down, restate the problem, ask clarifying questions, state assumptions, outline a simple version first, then iterate on the bottlenecks and failure cases while talking through trade-offs.
````

## Knowledge check

````quiz
Q: About how many requests per second is 10 million per day on average?
- 10
+ 115
- 1,000
- 10,000
E: 10,000,000 / 86,400 is about 115. Design for peaks several times higher.

Q: Which is the better first move in a design question?
- Draw the database tables
+ Ask clarifying questions about requirements and invariants
- Choose Kafka
- List technologies
E: Requirements drive every later choice.

Q: A read replica lags behind the primary. What can go wrong?
+ A user may not see their own just-written data
- Writes are lost
- The primary stops accepting writes
- Indexes are removed
E: Replication lag breaks read-your-writes unless you route those reads to the primary.
````

## Quick revision

- 8 steps: requirements, numbers, API/model, architecture, hard part, failure, scaling, observe + trade-offs.
- 10M/day is about 115/s; design for 5 to 10x peak. State assumptions aloud.
- CAP: C vs A during partitions; strong inside a service, eventual between services.
- Every choice: options, why, cost, what would change my mind.
- **Trap:** jumping to technologies before requirements.
