---
id: monolith-vs-microservices
title: Monolith vs microservices, patterns and CQRS
subject: architecture
group: fundamentals
order: 1
level: Core
frequency: high
tags: microservices, monolith, api gateway, service discovery, database per service, cqrs, event-driven, strangler, disadvantages, distributed systems
summary: What microservices buy you and what they cost, the patterns interviewers expect (gateway, discovery, database per service, CQRS, event-driven), and an honest list of disadvantages.
---

## What it is and why it exists

A **monolith** is one deployable unit containing all features and usually one database. **Microservices** split the system into small services, each owning one business capability, deployed and scaled independently and communicating over the network.

The real driver is **organisational and scaling independence**, not "modern architecture": many teams shipping without coordinating releases, and scaling hot parts separately. A well-structured **modular monolith** is often the better start; split when a module has a clearly different scaling, release or ownership need.

| | Monolith | Microservices |
| --- | --- | --- |
| Deployment | One unit, one pipeline | Many units, many pipelines |
| Calls | In-process, fast, transactional | Network: latency, timeouts, partial failure |
| Data | One DB, ACID transactions | Database per service, eventual consistency |
| Scaling | Whole app | Per service |
| Team coupling | High as it grows | Low if boundaries are right |
| Operational cost | Low | High: observability, deployment, networking |

## Core patterns

```mermaid
flowchart LR
  C["Client"] --> GW["API Gateway<br/>routing, auth, rate limit"]
  GW --> O["Order Service"]
  GW --> I["Inventory Service"]
  GW --> P["Payment Service"]
  O --> ODB[("Orders DB")]
  I --> IDB[("Inventory DB")]
  P --> PDB[("Payments DB")]
  O -. "events via Kafka" .-> I
  O -. "events via Kafka" .-> P
  REG["Service registry / DNS"] -.-> GW
```

- **API Gateway:** single entry point: routing, authentication, rate limiting, request aggregation (Spring Cloud Gateway, Kong, AWS API Gateway).
- **Service discovery:** services find each other by name, not IP (Kubernetes DNS/Services, Eureka, Consul).
- **Database per service:** each service owns its data and exposes it only through its API or events. Sharing a database re-creates the coupling you were escaping. Cost: no cross-service joins or ACID transactions, so you need sagas.
- **Synchronous (REST/gRPC) vs asynchronous (messaging):** sync is simple but couples availability (A down means B fails); async decouples in time and absorbs spikes but adds eventual consistency and harder debugging.
- **Strangler fig:** migrate a monolith gradually by routing slices of traffic to new services behind a facade.
- **Config, secrets, observability:** centralised config, distributed tracing (correlation ids, OpenTelemetry), centralised logs, metrics.
- **Resilience patterns:** timeouts, retries, circuit breaker, bulkhead (see the Resilience topic).

### CQRS and event sourcing

**CQRS (Command Query Responsibility Segregation):** separate the **write model** (commands that change state, enforcing business rules) from the **read model** (queries, denormalised for fast reads). The read side is updated from events, so it is **eventually consistent**. Use it when read and write loads or shapes differ a lot (an order-history screen versus order placement). Do not use it for simple CRUD: it doubles the moving parts.

**Event sourcing** stores the sequence of state-changing events instead of current state, giving an audit trail and replay, at a high complexity cost. CQRS does not require it.

## Disadvantages of microservices (be honest)

1. **Distributed system problems:** network latency, partial failure, timeouts, retries, duplicate messages.
2. **Data consistency:** no distributed ACID; sagas, outbox and idempotency are needed.
3. **Operational complexity:** dozens of pipelines, deployments, configs, versions, monitoring.
4. **Debugging and testing:** a request spans services; needs tracing, contract tests and test environments.
5. **Wrong boundaries are expensive:** a "distributed monolith" where services must deploy together has all the costs and none of the benefits.
6. **Duplication and versioning:** shared libraries and API compatibility become hard problems.
7. **Cost and latency overhead** of many network hops and infrastructure.

> [!TIP]
> Interview-friendly framing: "I would start with a modular monolith and extract a service when there is a concrete reason: independent scaling, a separate team, a different release cadence or isolation of a risky dependency."

## Interview questions

````qa
Q: Monolithic vs microservices architecture?
A: A monolith is a single deployable with one codebase and usually one database: simple to develop, test and run, with in-process calls and ACID transactions, but it couples releases and scaling as it grows. Microservices split capabilities into independently deployable services with their own data, enabling team autonomy and targeted scaling, at the cost of network failures, eventual consistency and heavy operational overhead.

Q: What are the disadvantages of microservices?
A: Distributed-system complexity (latency, partial failure, retries), loss of cross-service transactions and joins, operational and tooling overhead, harder debugging and testing, versioning of APIs, potential for a distributed monolith if boundaries are wrong, and higher infrastructure cost.

Q: Explain the microservice patterns you know.
A: API Gateway for a single entry point; service discovery; database per service; saga for distributed transactions; outbox for reliable event publishing; CQRS for separate read and write models; circuit breaker, retry and bulkhead for resilience; event-driven communication; strangler fig for migration; centralised config and distributed tracing for operations.

Q: Explain CQRS.
A: It separates commands (writes, which enforce invariants) from queries (reads, served from a model optimised for reading). The read model is typically updated asynchronously from events, so reads are eventually consistent. It helps when read and write requirements differ, and is overkill for simple CRUD.

Q: Why database per service?
A: It keeps services loosely coupled: a service can change its schema or technology without breaking others, and ownership of data is clear. The cost is that cross-service queries and transactions need APIs, events, read models or sagas.

Q: Synchronous vs asynchronous communication between services?
A: Synchronous (REST/gRPC) gives immediate responses and simple flow but ties availability and latency together and risks cascading failures. Asynchronous messaging decouples services in time, buffers spikes and enables event-driven designs, but introduces eventual consistency, ordering and duplicate-delivery concerns.

Q: How do you decide service boundaries?
A: Around business capabilities and bounded contexts (domain-driven design): high cohesion inside, low coupling between, each owning its data. If two services always change and deploy together or chat constantly, the boundary is probably wrong.

Q: What is an API gateway and what are its risks?
A: A single entry point handling routing, authentication, rate limiting and aggregation. Risks: it can become a bottleneck or single point of failure and accumulate business logic, so keep it thin, scaled and highly available.

Q: What is a distributed monolith?
A: Services that are technically separate but tightly coupled (shared database, synchronous chains, lock-step deployments), giving the complexity of microservices without their independence.

Q: Explain your project's CI/CD pipeline.
A: Describe real stages: commit triggers build and unit tests, static analysis and dependency scanning, integration tests, container image build and push, deploy to a test environment, automated smoke tests, promotion with approval, and rolling or canary production deployment with automated rollback on health-check failure. See the Delivery topic.
````

## Knowledge check

````quiz
Q: Which is a defining trait of a distributed monolith?
- Services scale independently
+ Services must be deployed together because they are tightly coupled
- Each service owns its data
- It uses an API gateway
E: Coupled deployment and shared data negate microservice benefits.

Q: In CQRS, why are reads typically eventually consistent?
- Reads bypass the database
+ The read model is updated asynchronously from write-side events
- Commands are optional
- Queries modify state
E: There is a delay between a write and the read model update.

Q: What is the main cost of database per service?
- Slower deployments
+ No cross-service joins or ACID transactions
- No scaling
- Mandatory event sourcing
E: Consistency across services needs sagas and eventual consistency.
````

## Quick revision

- Microservices solve team and scaling independence, not code quality; start modular.
- Patterns: gateway, discovery, DB per service, saga, outbox, CQRS, circuit breaker, strangler.
- Costs: network failure, eventual consistency, ops overhead, debugging, wrong boundaries.
- **Trap:** a shared database between services is the fastest route to a distributed monolith.
