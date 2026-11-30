---
id: verifying-ai-generated-code
title: Verifying AI-generated code and talking about Copilot's mistakes
subject: ai
group: applied
order: 2
level: Core
frequency: high
tags: copilot, ai generated code, code review, verification, hallucination, testing, static analysis, security, licence, prompt engineering, real example
summary: A practical checklist to decide whether Copilot-style code is right, the categories of mistakes AI tools make (with a runnable example of code that looks correct and is not), and how to answer the "tell me about a time Copilot got it wrong" question honestly.
---

## What it is and why it exists

AI assistants write code that **looks right**: idiomatic, confident, compiled in your head. That is exactly why they are dangerous. The skill interviewers test is a **verification habit**: you are accountable for every line you merge, whoever or whatever wrote it.

## A verification checklist

```mermaid
flowchart LR
  A["Prompt with constraints:<br/>versions, style, edge cases"] --> B["Read it line by line:<br/>do I understand it?"]
  B --> C["Compile and run"]
  C --> D["Tests: existing + new,<br/>edge and failure cases"]
  D --> E["Static analysis and security scan<br/>(Sonar, SpotBugs, dependency check)"]
  E --> F["Check docs for APIs,<br/>versions and behaviour"]
  F --> G["Review like a PR,<br/>then merge"]
```

1. **Understand it.** If you cannot explain every line, do not merge it. Ask the tool to explain, then verify the explanation.
2. **Compile and run.** Hallucinated methods, wrong imports and wrong versions fail here.
3. **Tests.** Write or review tests for **edge cases**: empty input, null, duplicates, negatives, huge values, concurrency, failure paths. Prefer writing the test first (or asking for tests, then reading them critically: AI tests often just mirror the AI code).
4. **Static analysis and scanners:** SonarQube, SpotBugs, SAST, dependency and licence checks catch injection, resource leaks and vulnerable libraries.
5. **Verify against the source of truth:** official docs and release notes for the APIs and versions you use.
6. **Check non-functional behaviour:** complexity, N+1 queries, memory, thread safety, logging of secrets.
7. **Review as a PR** against your team's standards, architecture and naming.
8. **Keep changes small** so review is possible. Never paste secrets or confidential code into tools your organisation has not approved.

## Typical ways AI code goes wrong

| Category | Example |
| --- | --- |
| **Hallucinated API** | Calls a method or library function that does not exist, or mixes two library versions |
| **Outdated knowledge** | Uses deprecated or removed APIs, old Spring/Java idioms |
| **Subtle logic bugs** | Off-by-one, integer overflow, wrong tie-breaking, ignores edge cases |
| **Security** | String-concatenated SQL, weak hashing, missing authorisation or validation, secrets in code |
| **Concurrency** | Shared mutable state in a singleton, non-atomic check-then-act, `SimpleDateFormat` as a static |
| **Performance** | N+1 queries, O(n²) loops, loading everything into memory |
| **Test illusions** | Tests that assert whatever the code does, or over-mock so nothing real is verified |
| **Style and design** | Duplicates existing utilities, ignores your architecture |

## Code you can run: plausible and wrong

Two classic snippets an assistant might produce. Both pass casual tests and fail at the edges:

```java title="SubtleBugDemo.java" run
public class SubtleBugDemo {
    static int midBuggy(int lo, int hi) { return (lo + hi) / 2; }          // looks right, passes small tests
    static int midSafe(int lo, int hi)  { return lo + (hi - lo) / 2; }

    static int bucketBuggy(String key, int buckets) { return Math.abs(key.hashCode()) % buckets; }
    static int bucketSafe(String key, int buckets)  { return Math.floorMod(key.hashCode(), buckets); }

    public static void main(String[] args) {
        System.out.println("small inputs agree:  " + midBuggy(10, 20) + " " + midSafe(10, 20));
        System.out.println("huge inputs differ:  " + midBuggy(2_000_000_000, 2_100_000_000) + " vs " + midSafe(2_000_000_000, 2_100_000_000));

        String unlucky = "polygenelubricants";                              // its hashCode() is Integer.MIN_VALUE
        System.out.println("Math.abs(MIN_VALUE) = " + Math.abs(unlucky.hashCode()));
        System.out.println("bucket buggy=" + bucketBuggy(unlucky, 10) + " safe=" + bucketSafe(unlucky, 10));
        System.out.println("ordinary key buggy=" + bucketBuggy("apple", 10) + " safe=" + bucketSafe("apple", 10));
    }
}
```

```output
small inputs agree:  15 15
huge inputs differ:  -97483648 vs 2050000000
Math.abs(MIN_VALUE) = -2147483648
bucket buggy=-8 safe=2
ordinary key buggy=0 safe=0
```

- `(lo + hi) / 2` is fine for small numbers and **overflows** for large ones (a famous bug that lived in the JDK's binary search for years). Safe: `lo + (hi - lo) / 2`.
- `Math.abs(hashCode) % n` looks like a safe bucket index, but `Math.abs(Integer.MIN_VALUE)` is **still negative**, giving a negative index that would crash a table. Safe: `Math.floorMod(hashCode, n)`.

A reviewer who only reads the happy path misses both. That is the habit to demonstrate.

## "Tell me about a time Copilot's code wasn't up to the mark"

This is a behavioural question about **your own experience**, so the only good answer is a **true** one. Use this structure, with a real incident from your work:

1. **Context:** what you were building and what you asked the tool for.
2. **What it produced** and why it looked acceptable.
3. **How you detected the problem:** a failing test, code review, static analysis, a production symptom, reading the docs.
4. **The impact** (or the near-miss) and how you fixed it.
5. **What you changed in your process:** tests first, smaller prompts, checklist, stricter review for AI-assisted changes.

Typical honest categories you may recognise from your own work: a method that did not exist in your library version, an outdated Spring configuration style, a missing null or empty-input case, an inefficient query in a loop, or generated tests that only mirrored the implementation. Pick the one that actually happened to you. If nothing serious happened, say so, and describe the checks that **prevented** problems; do not invent an incident.

## Interview questions

````qa
Q: How will you verify whether the code given by Copilot is right or wrong?
A: I treat it like code from an unknown junior developer. I read and understand every line, compile and run it, review it against the library versions and official docs, test it with normal, edge and failure cases (writing tests first or critically reviewing generated ones), run static analysis and security and dependency scans, check complexity, concurrency and query behaviour, and review it as a normal pull request. I keep prompts small and specific, and never paste secrets or confidential code into unapproved tools.

Q: Have you ever faced code from Copilot that was not up to the mark? Give a real example.
A: Answer from your own experience: describe what you asked for, what it produced, how you detected the problem (test, review, scanner, docs), the fix and the process change. Examples of honest categories are hallucinated or deprecated APIs, missing edge cases, inefficient queries or insecure constructs. If it has not happened to you, say so and explain the safeguards that would catch it.

Q: What are the risks of using AI coding assistants?
A: Incorrect or hallucinated code, subtle bugs, security vulnerabilities, outdated library usage, licence or IP issues, leakage of confidential code or secrets, and over-reliance that reduces understanding and ownership. Mitigate with review, tests, scanners, approved tools and clear team guidelines.

Q: How do you write good prompts for code generation?
A: State the language and framework versions, the exact behaviour and constraints, edge cases, the style or existing patterns to follow, and ask for small units with tests and an explanation of trade-offs. Provide relevant context and examples, and iterate.

Q: Can you trust AI-generated unit tests?
A: Not blindly. They often assert the current behaviour of the generated code, miss edge cases and over-mock. Review them for meaningful assertions, add boundary and failure cases, and run mutation or coverage checks.

Q: Will AI replace developers?
A: AI changes how developers work by automating routine code, but it needs people to define problems, make design and trade-off decisions, verify correctness and security, and own systems in production. A thoughtful answer emphasises using it to increase productivity while keeping accountability and judgment.

Q: How would you introduce AI coding tools to your team?
A: Start with approved tools and a pilot, define guidelines (what data may be shared, review requirements, licence checks), measure effect on cycle time and defects, train the team in verification habits and review AI-assisted changes with the same standards as any other code.
````

## Knowledge check

````quiz
Q: Which is the strongest first step after Copilot generates a method?
- Merge it, the tool is trained on millions of repos
+ Read and understand it, compile it and test it with edge cases
- Ask it to approve its own code
- Delete the existing tests
E: You remain accountable; verification comes before merging.

Q: `Math.abs(key.hashCode()) % n` can still be negative when:
- `n` is even
+ The hash code is `Integer.MIN_VALUE`, because `Math.abs` of it is negative
- `key` is a String
- `n` is prime
E: Use `Math.floorMod(hash, n)`.

Q: Interviewer asks for a real example of bad Copilot code and you have none. Best answer?
- Invent a dramatic outage
+ Say honestly that you haven't had a serious one, and explain the checks that catch such issues
- Refuse to answer
- Blame the tool vendor
E: Fabricated stories are exposed by follow-up questions.
````

## Quick revision

- Verify: understand, compile, test edges, scan, check docs, review as a PR. Small prompts. No secrets in unapproved tools.
- Failure types: hallucinated or outdated APIs, edge-case logic bugs, security, concurrency, performance, test illusions.
- Plausible but wrong: `(lo + hi) / 2` overflow; `Math.abs(hash) % n`.
- The "real example" question needs your own true story: context, output, detection, fix, process change.
- **Trap:** merging code you cannot explain.
