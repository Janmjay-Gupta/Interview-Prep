---
page: round-2-questions-2
title: Round 2 questions (2nd report)
order: 5
---

## Second Round 2 report: a more recent one from another friend

All 37 questions are kept, in the order reported. This list overlaps with the first report (HashMap, deadlock, circular dependencies, sealed classes), which is a useful signal: repeated questions are the ones to know cold. New areas compared with the first report are **SQL** (window functions, indexes, query optimization, phantom reads), **AI tools** (RAG, Copilot, agents), **REST and API versioning**, **ForkJoinPool and references**, **JUnit annotations** and **SDLC and Agile**.

| # | Question | Study here |
| --- | --- | --- |
| 1 | junit | [testing junit mockito](/topic/testing-junit-mockito), [junit5 in depth](/topic/junit5-in-depth) |
| 2 | @BeforeAll | [junit5 in depth](/topic/junit5-in-depth) |
| 3 | mockito | [testing junit mockito](/topic/testing-junit-mockito), [junit5 in depth](/topic/junit5-in-depth) |
| 4 | stub, spy | [testing junit mockito](/topic/testing-junit-mockito) |
| 5 | RAG | [rag explained](/topic/rag-explained) |
| 6 | Copilot and LLMs | [llm fundamentals for developers](/topic/llm-fundamentals-for-developers) |
| 7 | JUnit annotations | [junit5 in depth](/topic/junit5-in-depth) |
| 8 | How would you integrate a new AI agent into your application | [integrating ai agents](/topic/integrating-ai-agents) |
| 9 | Second non-repeating character | [coding problem](/practice/second-non-repeating-character) |
| 10 | Window functions in SQL, 4th highest salary | [sql window functions](/topic/sql-window-functions), [coding problem](/practice/nth-highest-salary) |
| 11 | Garbage collector internal working | [jvm memory gc](/topic/jvm-memory-gc) |
| 12 | SDLC stages and roles | [sdlc agile roles](/topic/sdlc-agile-roles) |
| 13 | SOLID principles | [solid and patterns](/topic/solid-and-patterns) |
| 14 | REST principles | [rest api design](/topic/rest-api-design) |
| 15 | ConcurrentHashMap internal working | [concurrent collections](/topic/concurrent-collections) |
| 16 | Query optimization | [sql query optimization](/topic/sql-query-optimization) |
| 17 | SQL indexes internal working | [sql indexes internals](/topic/sql-indexes-internals) |
| 18 | Design patterns | [solid and patterns](/topic/solid-and-patterns) |
| 19 | Phantom reads | [sql transactions isolation](/topic/sql-transactions-isolation) |
| 20 | The volatile keyword | [jmm volatile](/topic/jmm-volatile) |
| 21 | Streams and parallel streams | [streams internals](/topic/streams-internals) |
| 22 | Parallel streams internal working | [forkjoin parallel streams](/topic/forkjoin-parallel-streams) |
| 23 | Where to use parallel streams | [forkjoin parallel streams](/topic/forkjoin-parallel-streams), [streams internals](/topic/streams-internals) |
| 24 | ForkJoinPool internal working | [forkjoin parallel streams](/topic/forkjoin-parallel-streams) |
| 25 | Object references: strong, weak | [java references](/topic/java-references) |
| 26 | Spring Boot auto configuration | [boot autoconfig starters](/topic/boot-autoconfig-starters) |
| 27 | Types of bean scopes | [spring ioc lifecycle](/topic/spring-ioc-lifecycle) |
| 28 | Difference between IoC and DI | [spring ioc lifecycle](/topic/spring-ioc-lifecycle), [spring di circular](/topic/spring-di-circular) |
| 29 | Hash collisions | [hashmap internals](/topic/hashmap-internals), [equals hashcode](/topic/equals-hashcode) |
| 30 | N + 1 query problem | [jpa n plus one](/topic/jpa-n-plus-one) |
| 31 | API versioning | [rest api design](/topic/rest-api-design) |
| 32 | Agile frameworks | [sdlc agile roles](/topic/sdlc-agile-roles) |
| 33 | How will you verify whether the code given by Copilot is right or wrong | [verifying ai generated code](/topic/verifying-ai-generated-code) |
| 34 | Have you faced Copilot code that was not up to the mark? A real example from your project | [verifying ai generated code](/topic/verifying-ai-generated-code) |
| 35 | What are sealed classes | [modern java features](/topic/modern-java-features) |
| 36 | What is deadlock | [locks deadlock](/topic/locks-deadlock) |
| 37 | What is a circular dependency and how can we avoid it | [spring di circular](/topic/spring-di-circular) |

## What this list tells you

````qa
Q: Which questions appear in both Round 2 reports?
A: HashMap and hash collisions, ConcurrentHashMap, deadlock, circular dependency, N+1, sealed classes, Mockito (stub, spy), garbage collection, streams and parallel streams, Spring Boot auto-configuration and SOLID or design patterns. Treat these as must-know and prepare them to the "internals, failure mode, trade-off" depth.

Q: What is new in this report and how should I prepare for it?
A: SQL depth (window functions with the Nth highest salary, how indexes work internally, query optimization, phantom reads), AI tools (RAG, Copilot and LLMs, integrating an agent, verifying generated code), REST principles and API versioning, ForkJoinPool internals, object references and JUnit annotations. Follow the Study path tab: Stage 5 covers SQL and REST, Stage 7 covers AI and process.

Q: How should I handle the two Copilot questions?
A: The verification question needs a clear checklist (read, compile, test edge cases, scan, check docs, review as a pull request). The "real example" question needs a true story from your own work, structured as context, what the tool produced, how you detected the problem, the fix and what you changed in your process. If you have no serious incident, say so honestly and describe the safeguards. The AI topics give you the structure and examples of typical failure types.
````
