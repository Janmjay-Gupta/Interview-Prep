---
id: kafka-fundamentals
title: Kafka fundamentals: partitions, offsets, consumer groups and delivery guarantees
subject: architecture
group: distributed
order: 2
level: Advanced
frequency: high
tags: kafka, partition, offset, consumer group, rebalance, ordering, at-least-once, exactly-once, dead letter queue, retention, acks, idempotent producer
summary: How Kafka stores and distributes events, why ordering exists only within a partition, how offset commits decide delivery semantics, and what happens during rebalances and poison messages.
---

## What it is and why it exists

Kafka is a **distributed, durable, append-only log**. Producers append records to a **topic**; consumers read them at their own pace and can **re-read** them. It decouples services (asynchronous, buffered, replayable) and handles very high throughput.

## Internal working

```mermaid
flowchart LR
  P["Producers"] -->|"key hash picks partition"| T
  subgraph T["Topic: orders (3 partitions)"]
    direction TB
    P0["Partition 0: o1 o4 o7 ..."]
    P1["Partition 1: o2 o5 o8 ..."]
    P2["Partition 2: o3 o6 o9 ..."]
  end
  P0 --> C1["Consumer A (group X)"]
  P1 --> C2["Consumer B (group X)"]
  P2 --> C2
  P0 --> D["Consumer D (group Y, independent)"]
```

- **Topic** is split into **partitions**. Each partition is an ordered, immutable sequence; every record has an **offset** (its position). Partitions are the unit of **parallelism and ordering**.
- **Key:** records with the same key go to the same partition (hash of key), so **ordering is guaranteed only within a partition**. Key by entity id (orderId) to keep one order's events in sequence. No key means round-robin and no ordering.
- **Replication:** each partition has a leader and followers on other brokers. `min.insync.replicas` plus producer `acks=all` makes a write survive a broker loss. Recent Kafka versions use KRaft instead of ZooKeeper for metadata.
- **Consumer group:** consumers sharing a `group.id` split the partitions: **each partition is read by at most one consumer in the group**. More consumers than partitions leaves some idle, so **partition count caps parallelism**. Different groups each get every record independently.
- **Offsets:** each group tracks the last position it processed per partition (stored in the internal `__consumer_offsets` topic). **When you commit the offset determines your delivery semantics.**
- **Retention:** records stay for `retention.ms` or up to `retention.bytes` regardless of being consumed; **log compaction** keeps the latest value per key.

## Delivery semantics

| Semantics | How | Risk |
| --- | --- | --- |
| At-most-once | Commit offset **before** processing | Message lost if processing crashes |
| **At-least-once** (typical) | Process, **then** commit | Duplicates after a crash or rebalance |
| Exactly-once (within Kafka) | Idempotent producer (`enable.idempotence=true`, default in recent versions) + transactions + `read_committed` consumers | Complexity; does **not** cover your database or HTTP calls |

So in practice: **at-least-once delivery plus idempotent consumers**.

Producer settings that matter: `acks=all`, idempotence on, `retries`, `linger.ms`/`batch.size` for throughput, `compression.type`. Consumer settings: `enable.auto.commit=false` with manual commits after successful processing, `max.poll.records`, `max.poll.interval.ms` (if processing a batch takes longer, the consumer is considered dead and the group rebalances).

## Rebalancing

When consumers join, leave, crash or miss the poll deadline, partitions are reassigned. During an *eager* rebalance consumption **pauses** for the whole group; cooperative rebalancing (incremental) reduces that. Uncommitted work is redelivered to the new owner, hence duplicates. Mitigate with idempotent processing, `static.membership` for rolling restarts, shorter processing per poll, and not doing slow blocking work inside the poll loop.

## Poison messages and retries: dead-letter topic

A record that always fails (bad payload) must not block its partition forever. Pattern: retry a few times with backoff (possibly via retry topics), then publish to a **dead-letter topic (DLT)** with the error context, alert, and allow replay after a fix. In Spring Kafka: `DefaultErrorHandler` with `DeadLetterPublishingRecoverer` and a `BackOff`.

```java
@KafkaListener(topics = "orders", groupId = "inventory")
public void onOrder(OrderCreated event, Acknowledgment ack) {
    if (processed.exists(event.id())) { ack.acknowledge(); return; }     // idempotent consumer
    inventory.reserve(event);                                            // + insert processed(event.id) in the same DB transaction
    ack.acknowledge();                                                   // commit offset after success
}
```

## Real-world: consumer lag and ordering

- **Consumer lag** (latest offset minus committed offset) is the key health metric; alert when it grows.
- Need strict order for an entity? One partition per key, single-threaded per partition. Need more throughput? More partitions and consumers (partition count is hard to reduce later and changing it changes key-to-partition mapping).
- Kafka vs RabbitMQ: Kafka is a log (replay, high throughput, consumers pull and track offsets); RabbitMQ is a broker with smart routing and per-message acks, deleting messages when consumed.

## Interview questions

````qa
Q: Explain Kafka architecture: producers, consumers, partitions, offsets and consumer groups.
A: Producers append records to topics, which are split into partitions, each an ordered append-only log replicated across brokers. Each record has an offset within its partition. Consumers in a consumer group divide the partitions so each partition is read by one consumer in the group; different groups read independently. Consumers commit offsets to record progress.

Q: How does Kafka guarantee ordering?
A: Only within a single partition. Records with the same key go to the same partition, so keying by entity id preserves the order of that entity's events. There is no ordering across partitions.

Q: At-least-once vs exactly-once delivery?
A: At-least-once: commit the offset after processing, so failures cause redelivery and duplicates. Exactly-once within Kafka uses the idempotent producer and transactions with read-committed consumers. Across external systems you still need idempotent consumers to get exactly-once effects.

Q: What happens during a consumer group rebalance?
A: Partitions are reassigned among consumers when membership changes or a consumer misses its poll interval. Consumption pauses (fully for eager rebalancing), uncommitted records are redelivered to the new owner, so duplicates are possible. Use idempotent processing, cooperative rebalancing and static membership.

Q: How do you scale consumption?
A: Add consumers to the group up to the number of partitions; beyond that extra consumers are idle. To go further, increase partitions (which affects key mapping) or process batches in parallel while preserving per-key order.

Q: What is a dead-letter queue/topic?
A: A topic where messages that repeatedly fail processing are sent with error metadata, so they do not block the partition and can be inspected and replayed later.

Q: What is consumer lag?
A: The difference between the latest offset in a partition and the group's committed offset. Growing lag means consumers are not keeping up.

Q: What retention options does Kafka have?
A: Time-based (`retention.ms`) and size-based (`retention.bytes`) deletion, or log compaction that retains the latest record per key. Retention is independent of whether consumers have read the data.

Q: What settings make a producer durable?
A: `acks=all` with a topic `min.insync.replicas` of at least 2 and replication factor 3, idempotence enabled, and sensible retries and delivery timeout.
````

## Knowledge check

````quiz
Q: A topic has 4 partitions and one consumer group with 6 consumers. How many consumers are actively reading?
- 6
+ 4
- 1
- 24
E: Each partition is assigned to at most one consumer per group; two are idle.

Q: You commit the offset before processing the record and the app crashes mid-processing. What is the semantic?
+ At-most-once: the record is lost
- At-least-once
- Exactly-once
- Ordered delivery
E: The committed offset skips the unprocessed record on restart.

Q: How do you keep all events for one order in order?
- Use many topics
+ Use the orderId as the record key
- Use random partitioning
- Increase the retention
E: Same key means same partition, and a partition is ordered.
````

## Quick revision

- Topic = partitions = ordered logs; ordering only per partition; key by entity id.
- Consumer group: one consumer per partition; partitions cap parallelism.
- Commit after processing = at-least-once; make consumers idempotent. DLT for poison messages.
- Rebalances pause and redeliver; watch consumer lag.
- **Trap:** "Kafka gives exactly-once" is only true inside Kafka.
