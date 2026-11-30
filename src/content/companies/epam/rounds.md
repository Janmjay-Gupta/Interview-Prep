---
page: rounds
title: Round-wise plan
order: 3
---

## Round 1: coding and Java fundamentals (if scheduled)

Reported content: Stream API tasks, Java 8 features and collections, one medium coding problem.

- [ ] Do all fifteen [Stream drills](/topic/stream-coding-drills) without notes
- [ ] Solve the EPAM-tagged problems on the **Coding problems** tab, each in under 25 minutes, speaking aloud
- [ ] Explain [HashMap](/topic/hashmap-internals) and [equals/hashCode](/topic/equals-hashcode) without looking
- [ ] Know the four method-reference kinds and why `Comparator` is a [functional interface](/topic/functional-interfaces)

## Round 2: technical deep dive (60 to 90 minutes)

Reported content: Java internals, Spring Boot, transactions, microservices, design patterns, testing, with scenario follow-ups, plus a coding problem.

| Block | Topics | Depth goal |
| --- | --- | --- |
| Java core | [Collections](/topic/list-implementations), [concurrent collections](/topic/concurrent-collections), [memory model](/topic/jmm-volatile), [locks](/topic/locks-deadlock), [executors](/topic/executors-completablefuture), [JVM and GC](/topic/jvm-memory-gc), [OOM](/topic/oom-troubleshooting), [virtual threads](/topic/virtual-threads) | mechanism, failure, trade-off |
| Spring | [IoC](/topic/spring-ioc-lifecycle), [DI](/topic/spring-di-circular), [proxies](/topic/spring-proxies-aop), [Boot](/topic/boot-autoconfig-starters), [@Transactional](/topic/transactional-internals), [N+1](/topic/jpa-n-plus-one) | the "why doesn't this work" cases |
| Architecture | [Microservices](/topic/monolith-vs-microservices), [resilience](/topic/resilience-patterns), [idempotency and saga](/topic/distributed-consistency), [Kafka](/topic/kafka-fundamentals) | patterns and failure behaviour |
| Design | [SOLID and patterns](/topic/solid-and-patterns), [testing](/topic/testing-junit-mockito) | an example from your own code |

Each topic ends with an interview-questions section: answer aloud first, then open the answer. **Flag** every question that felt shaky; they appear on the dashboard as weak areas.

## Round 3: project and managerial (technical-managerial)

Reported content: design choices in your project, an order/inventory/payment style design with failure follow-ups, scenario questions, behavioural questions, and in at least one case a Java code review.

- [ ] Prepare the [project kit](/topic/project-story-kit): brief, diagram from memory, four PROOF stories
- [ ] Learn the [eight-step design framework](/topic/design-framework) and the [reference design](/topic/order-inventory-payment)
- [ ] Rehearse the [scenario playbook](/topic/scenario-playbook) aloud
- [ ] Practise the [code-review checklist](/topic/code-review-checklist) on the four snippets
- [ ] Write your answers to the [managerial questions](/topic/managerial-answers) in your own words

## Client round (if any)

Reported as project discussion: production issues handled, architecture decisions, scalability and past distributed-systems experience. Reuse your PROOF stories and diagram.

## Suggested order for a few days of preparation

1. **Day 1:** HashMap, equals/hashCode, concurrent collections, lists; problems: two-sum, group anagrams, 3Sum.
2. **Day 2:** functional interfaces, streams, drills; problems: longest substring, max consecutive ones, container.
3. **Day 3:** memory model, locks, executors, JVM, OOM; Spring IoC, DI, proxies.
4. **Day 4:** transactions, N+1, Boot, testing; problems: permutations, combination sum, binary search.
5. **Day 5:** microservices, resilience, saga, Kafka; Angular minimum; problems: BFS currency, LRU.
6. **Day 6:** full mock, project kit, redraw the diagram, light revision only.
