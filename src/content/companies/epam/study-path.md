---
page: study-path
title: Study path
order: 2
---

## How to use this page

The recruiter shared the topic list for your second round. This page turns it into a **progressive path**: each stage builds on the previous one, and every item links to a page that teaches the idea, the internals, the failure modes and the follow-up questions. Work in order. Do not skip Stage 1: HashMap and the collections come back in many other questions.

For every topic: read it, answer the **Interview questions** aloud before opening the answers, **flag** anything shaky, then do the quiz.

## Recruiter list mapped to topics

| Recruiter topic | Where it is covered |
| --- | --- |
| Java 8, 17 and 21 features | [Java 8 features](/topic/java-8-features), [Modern Java 9 to 21](/topic/modern-java-features), [Virtual threads](/topic/virtual-threads) |
| REST API | [REST principles, design and versioning](/topic/rest-api-design), [Idempotency](/topic/distributed-consistency), [Actuator and error handling](/topic/actuator-error-handling) |
| Spring Boot | [Auto-configuration](/topic/boot-autoconfig-starters), [IoC and lifecycle](/topic/spring-ioc-lifecycle), [DI and circular dependencies](/topic/spring-di-circular), [Proxies](/topic/spring-proxies-aop), [MVC request lifecycle](/topic/spring-mvc-request-lifecycle) |
| Microservices | [Monolith vs microservices](/topic/monolith-vs-microservices), [Resilience](/topic/resilience-patterns), [Saga and outbox](/topic/distributed-consistency), [Kafka](/topic/kafka-fundamentals) |
| HashMap | [equals and hashCode](/topic/equals-hashcode), [HashMap internals](/topic/hashmap-internals), [Concurrent collections](/topic/concurrent-collections) |
| Spring transaction | [@Transactional internals](/topic/transactional-internals), [N+1](/topic/jpa-n-plus-one) |
| SQL | [Window functions](/topic/sql-window-functions), [Indexes](/topic/sql-indexes-internals), [Query optimization](/topic/sql-query-optimization), [Transactions and isolation](/topic/sql-transactions-isolation) |
| Data structures: Collections in depth | [Collections framework](/topic/collections-framework-deep-dive), [Lists and trees](/topic/list-implementations), [HashMap](/topic/hashmap-internals), [Concurrent collections](/topic/concurrent-collections) |
| Cloud (AWS, lightly) | [AWS for Java developers](/topic/aws-for-java-developers), [Docker, Kubernetes, CI/CD](/topic/devops-docker-k8s-cicd) |
| Coding | The **Coding problems** tab, [Stream drills](/topic/stream-coding-drills), and the [two-pointer and HashMap sessions](/practice) |
| AI tools knowledge | [LLM and Copilot basics](/topic/llm-fundamentals-for-developers), [RAG](/topic/rag-explained), [Integrating AI agents](/topic/integrating-ai-agents), [Verifying AI-generated code](/topic/verifying-ai-generated-code) |
| Garbage collection | [JVM memory and GC](/topic/jvm-memory-gc), [References](/topic/java-references), [OOM troubleshooting](/topic/oom-troubleshooting) |
| JUnit | [Testing with Mockito](/topic/testing-junit-mockito), [JUnit 5 in depth](/topic/junit5-in-depth) |
| Spring Boot and Spring Security | [Security basics and JWT](/topic/spring-security-jwt), [Security in depth](/topic/spring-security-deep-dive) |

## The progressive path

### Stage 1: Collections and hashing (the foundation)

1. [Collections framework in depth](/topic/collections-framework-deep-dive): the map of everything and the traps
2. [equals and hashCode](/topic/equals-hashcode)
3. [HashMap internals](/topic/hashmap-internals): and build one yourself
4. [Concurrent collections](/topic/concurrent-collections): ConcurrentHashMap, fail-fast vs fail-safe
5. [Lists, Deque and trees](/topic/list-implementations)

*Why first:* HashMap, ConcurrentHashMap, hash collisions and the equals/hashCode contract appear in a large share of reported questions, and the later topics reuse them.

### Stage 2: Modern Java and streams

6. [Java 8 features](/topic/java-8-features)
7. [Functional interfaces and lambdas](/topic/functional-interfaces)
8. [Streams, collectors and parallel streams](/topic/streams-internals)
9. [ForkJoinPool and where to use parallel streams](/topic/forkjoin-parallel-streams)
10. [Records, sealed classes, Optional (Java 9 to 21)](/topic/modern-java-features)
11. [Stream coding drills](/topic/stream-coding-drills)

### Stage 3: Concurrency and the JVM

12. [Memory model and volatile](/topic/jmm-volatile)
13. [Locks, synchronized and deadlock](/topic/locks-deadlock)
14. [Executors and CompletableFuture](/topic/executors-completablefuture)
15. [Virtual threads](/topic/virtual-threads)
16. [JVM memory and garbage collection](/topic/jvm-memory-gc)
17. [References: strong, soft, weak, phantom](/topic/java-references)
18. [OutOfMemoryError troubleshooting](/topic/oom-troubleshooting)

### Stage 4: Spring and Spring Boot

19. [IoC, ApplicationContext, bean lifecycle and scopes](/topic/spring-ioc-lifecycle)
20. [Dependency injection and circular dependencies](/topic/spring-di-circular)
21. [Proxies and AOP](/topic/spring-proxies-aop)
22. [Auto-configuration and starters](/topic/boot-autoconfig-starters)
23. [MVC request lifecycle](/topic/spring-mvc-request-lifecycle)
24. [Actuator and error handling](/topic/actuator-error-handling)
25. [@Transactional](/topic/transactional-internals) and [N+1](/topic/jpa-n-plus-one)
26. [Security basics](/topic/spring-security-jwt) then [Security in depth](/topic/spring-security-deep-dive)
27. [Mockito and testing](/topic/testing-junit-mockito) then [JUnit 5 in depth](/topic/junit5-in-depth)

### Stage 5: SQL and APIs

28. [Window functions and the Nth highest salary](/topic/sql-window-functions)
29. [How indexes work](/topic/sql-indexes-internals)
30. [Query optimization](/topic/sql-query-optimization)
31. [Transactions, isolation and phantom reads](/topic/sql-transactions-isolation)
32. [REST principles and API versioning](/topic/rest-api-design)

### Stage 6: Architecture and cloud

33. [Monolith vs microservices, CQRS](/topic/monolith-vs-microservices)
34. [Resilience patterns](/topic/resilience-patterns)
35. [Idempotency, saga, outbox](/topic/distributed-consistency)
36. [Kafka](/topic/kafka-fundamentals)
37. [AWS for Java developers](/topic/aws-for-java-developers) and [Docker, Kubernetes, CI/CD](/topic/devops-docker-k8s-cicd)

### Stage 7: AI tools, process and patterns

38. [LLMs and Copilot](/topic/llm-fundamentals-for-developers)
39. [RAG](/topic/rag-explained)
40. [Integrating an AI agent](/topic/integrating-ai-agents)
41. [Verifying AI-generated code](/topic/verifying-ai-generated-code)
42. [SOLID and design patterns](/topic/solid-and-patterns)
43. [SDLC, Agile and roles](/topic/sdlc-agile-roles)

## A compressed plan for a few days

Hours are suggestions for about 6 hours a day. Cut Stage 7 to a skim if you are short on time, but do not cut Stages 1 to 5.

| Day | Focus | Coding practice |
| --- | --- | --- |
| 1 | Stage 1 and Stage 2 | [Two Sum](/practice/two-sum), [First non-repeating](/practice/first-non-repeating-character), [Second non-repeating](/practice/second-non-repeating-character), [Group anagrams](/practice/group-anagrams) |
| 2 | Stage 3 (concurrency, JVM, references, OOM) | [3Sum](/practice/three-sum), [Container](/practice/container-with-most-water), [Nth highest salary](/practice/nth-highest-salary) |
| 3 | Stage 4 (Spring, transactions, security, tests) | [Longest substring](/practice/longest-substring-without-repeating), [Max consecutive ones](/practice/max-consecutive-ones-iii) |
| 4 | Stage 5 and Stage 6 (SQL, REST, microservices, AWS) | [Merge sorted arrays](/practice/merge-sorted-arrays), [Permutations](/practice/permutations), [Currency BFS](/practice/currency-conversion) |
| 5 | Stage 7, weak areas from the dashboard, mock round | Redo your flagged problems under a timer |

## Cross-question practice

Interviewers at this level follow every answer with "why" and "what breaks". After each topic, say out loud:

1. How does it work inside?
2. What goes wrong, and what does the symptom look like?
3. What would you choose instead, and why?
4. Where have I seen this in my own project?
