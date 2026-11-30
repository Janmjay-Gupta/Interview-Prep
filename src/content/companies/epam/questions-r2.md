---
page: round-2-questions
title: Round 2 questions
order: 4
---

## Technical round (TR) questions reported by your friend

All 62 questions are kept. Each links to the topic whose **Interview questions** section answers it with the mechanism, failure mode and trade-off.

| # | Question | Study here |
| --- | --- | --- |
| 1 | Why LinkedList in Java is a doubly linked list | [list implementations](/topic/list-implementations) |
| 2 | Why does it implement Deque | [list implementations](/topic/list-implementations) |
| 3 | equals and hashCode contract | [equals hashcode](/topic/equals-hashcode) |
| 4 | Why do functional interfaces only have one abstract method | [functional interfaces](/topic/functional-interfaces) |
| 5 | Comparator is a functional interface, why does it have two abstract methods | [functional interfaces](/topic/functional-interfaces) |
| 6 | What are streams | [streams internals](/topic/streams-internals) |
| 7 | Internal working of streams | [streams internals](/topic/streams-internals) |
| 8 | What are intermediate and terminal operations | [streams internals](/topic/streams-internals) |
| 9 | What versions of Java have you used | [modern java features](/topic/modern-java-features) |
| 10 | What features did you use in Java 9+ | [modern java features](/topic/modern-java-features) |
| 11 | What are records | [modern java features](/topic/modern-java-features) |
| 12 | Can records be used as model entities | [modern java features](/topic/modern-java-features) |
| 13 | What are sealed classes | [modern java features](/topic/modern-java-features) |
| 14 | What are virtual threads | [virtual threads](/topic/virtual-threads) |
| 15 | Why do we need virtual threads | [virtual threads](/topic/virtual-threads) |
| 16 | Input swiss: index of the first non-repeating character (output 1) | [stream coding drills](/topic/stream-coding-drills), [coding problem](/practice/first-non-repeating-character) |
| 17 | Partition strings starting with A/a vs the rest, join the A/a strings with commas | [stream coding drills](/topic/stream-coding-drills) |
| 18 | Can two different objects have the same hashCode | [equals hashcode](/topic/equals-hashcode) |
| 19 | Fail-fast and fail-safe iterators | [concurrent collections](/topic/concurrent-collections) |
| 20 | Explain the Java memory model | [jmm volatile](/topic/jmm-volatile), [jvm memory gc](/topic/jvm-memory-gc) |
| 21 | Why ArrayList extends AbstractList and LinkedList extends AbstractSequentialList | [list implementations](/topic/list-implementations) |
| 22 | How to fix an OutOfMemoryError | [oom troubleshooting](/topic/oom-troubleshooting) |
| 23 | What is deadlock | [locks deadlock](/topic/locks-deadlock) |
| 24 | Internal working of garbage collection | [jvm memory gc](/topic/jvm-memory-gc) |
| 25 | What is the use of parallel streams over streams | [streams internals](/topic/streams-internals) |
| 26 | How platform threads differ from virtual threads | [virtual threads](/topic/virtual-threads) |
| 27 | Internal working of Collectors.joining() | [streams internals](/topic/streams-internals) |
| 28 | Internal working of Collectors.counting() | [streams internals](/topic/streams-internals) |
| 29 | Spring vs Spring Boot | [spring ioc lifecycle](/topic/spring-ioc-lifecycle), [boot autoconfig starters](/topic/boot-autoconfig-starters) |
| 30 | Explain Spring Boot starters | [boot autoconfig starters](/topic/boot-autoconfig-starters) |
| 31 | What are ApplicationContext and BeanFactory used for | [spring ioc lifecycle](/topic/spring-ioc-lifecycle) |
| 32 | Differences between ApplicationContext and BeanFactory | [spring ioc lifecycle](/topic/spring-ioc-lifecycle) |
| 33 | Bean lifecycle | [spring ioc lifecycle](/topic/spring-ioc-lifecycle) |
| 34 | What is dependency injection | [spring di circular](/topic/spring-di-circular) |
| 35 | Why constructor injection over setter or field injection | [spring di circular](/topic/spring-di-circular) |
| 36 | What is a circular dependency and how do you resolve it | [spring di circular](/topic/spring-di-circular) |
| 37 | Can a @Lazy component be injected through constructor injection | [spring di circular](/topic/spring-di-circular) |
| 38 | What is Spring Actuator and explain its endpoints | [actuator error handling](/topic/actuator-error-handling) |
| 39 | What is a proxy in a Spring Boot application | [spring proxies aop](/topic/spring-proxies-aop) |
| 40 | How Spring manages dependencies | [spring di circular](/topic/spring-di-circular), [spring ioc lifecycle](/topic/spring-ioc-lifecycle) |
| 41 | How will it know what version of a dependency to use | [boot autoconfig starters](/topic/boot-autoconfig-starters) |
| 42 | Explain the N+1 query problem | [jpa n plus one](/topic/jpa-n-plus-one) |
| 43 | Solutions for the N+1 query problem | [jpa n plus one](/topic/jpa-n-plus-one) |
| 44 | Explain the internal working of @Transactional | [transactional internals](/topic/transactional-internals) |
| 45 | Explain transaction propagation | [transactional internals](/topic/transactional-internals) |
| 46 | What is idempotency | [distributed consistency](/topic/distributed-consistency) |
| 47 | What are idempotent REST calls | [distributed consistency](/topic/distributed-consistency) |
| 48 | Monolithic vs microservices architecture | [monolith vs microservices](/topic/monolith-vs-microservices) |
| 49 | Explain microservice patterns | [monolith vs microservices](/topic/monolith-vs-microservices) |
| 50 | Explain your project's CI/CD pipeline | [devops docker k8s cicd](/topic/devops-docker-k8s-cicd) |
| 51 | Explain CQRS | [monolith vs microservices](/topic/monolith-vs-microservices) |
| 52 | Why is unit testing needed | [testing junit mockito](/topic/testing-junit-mockito) |
| 53 | JUnit 4 vs JUnit 5 | [testing junit mockito](/topic/testing-junit-mockito) |
| 54 | What is a spy, stub and mock | [testing junit mockito](/topic/testing-junit-mockito) |
| 55 | What is Mockito | [testing junit mockito](/topic/testing-junit-mockito) |
| 56 | Angular components | [angular essentials](/topic/angular-essentials) |
| 57 | Observable | [rxjs operators](/topic/rxjs-operators) |
| 58 | RxJS | [rxjs operators](/topic/rxjs-operators) |
| 59 | Directive | [angular essentials](/topic/angular-essentials) |
| 60 | Pipes | [angular essentials](/topic/angular-essentials) |
| 61 | What you know about Docker and Kubernetes | [devops docker k8s cicd](/topic/devops-docker-k8s-cicd) |
| 62 | Disadvantages of microservices | [monolith vs microservices](/topic/monolith-vs-microservices) |

## How to drill them

````qa
Q: How should I practise these 62 questions in a few days?
A: Group them by the study links above (about 20 topics). For each topic, say the answer aloud in 60 to 90 seconds, then answer the follow-up chain: *why does it work that way, what breaks, what would you pick instead and why*. Flag anything shaky so it appears in your weak areas on the dashboard.

Q: What is the most common reason a "known" question still goes badly?
A: Stopping at the definition. Prepare the mechanism (what happens inside), one failure scenario with its exact symptom, and a trade-off. Candidates reported as "neutral" in public posts covered the right topics at definition level.
````
