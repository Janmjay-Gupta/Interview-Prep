---
id: project-story-kit
title: Your project kit: brief, diagram, PROOF stories and the fastest way to learn it
subject: career
group: project
order: 1
level: Core
frequency: high
tags: project, architecture diagram, proof method, production incident, trade-off, star, technical round, managerial round, interview stories
summary: What to prepare about your own project: a one-page brief, a diagram you can draw from memory, four evidence-backed stories (incident, performance, trade-off, disagreement), and a fast plan to understand the parts you did not build.
---

## Why this matters more than any topic

In project and managerial rounds the interviewer cannot check definitions, so they test whether you actually **own** your work: what you decided, why, and what the evidence was. Vague answers ("we used Kafka") lose to specific ones ("I chose Kafka over REST between Order and Inventory because checkout spikes were taking Inventory down; consumer lag alerts and idempotent handlers followed"). Everything below is a template: fill it with **your real facts only**. Do not invent numbers.

## Step 1: the one-page brief (fill every line in 1 to 2 sentences)

- [ ] Business problem and who the users are
- [ ] Scale: users, peak requests per second, data volume, number of services
- [ ] Your services: what each owns, main endpoints, main tables
- [ ] How services talk: REST, Feign/WebClient, Kafka topics
- [ ] Auth: how the Angular app gets a token and how the backend validates it
- [ ] Data: which database, where transactions start and end, any caching
- [ ] Deployment: CI/CD stages, environments, Kubernetes or VMs, cloud
- [ ] Observability: logs, metrics, alerts, tracing tools
- [ ] Your role: what you personally designed, built and owned

Anything you cannot fill is a question to answer from the code or a teammate.

## Step 2: a diagram you can draw from memory

Practise until you can draw it in two minutes, narrating one request end to end. Use this shape as a starting point and replace the boxes with your real components:

```mermaid
flowchart LR
  U["Angular SPA"] --> GW["API Gateway / Ingress"]
  GW --> A["Service A"]
  GW --> B["Service B"]
  A --> DBA[("DB A")]
  B --> DBB[("DB B")]
  A -. "event" .-> K[["Kafka / queue"]]
  K -.-> B
  A --> EXT["External API"]
```

Be ready to answer for each arrow: sync or async, what happens when it fails, what the timeout is, and who retries.

## Step 3: learn your project quickly (a plan for a few days)

1. Read each service's `pom.xml`/`build.gradle` and `application.yml`: they reveal the real stack (database, Kafka, cache, integrations, security).
2. **Trace one important request** through the code: Angular component, service, HTTP call, controller, service, repository, database. Note every annotation and where the transaction starts.
3. Open the CI/CD file (Jenkinsfile, GitHub Actions, GitLab CI) and the Dockerfile or Helm chart.
4. Search past incidents, Jira bugs or Git history for "fix", "timeout", "performance": pick one you touched.
5. Ask a teammate three questions: why this architecture, the worst outage in the last year, the biggest performance fix.
6. Redraw the architecture from memory, compare with reality, repeat until it matches.

## Step 4: four stories, checked with PROOF

Prepare each story, then test it with **PROOF**, a checklist used in this prep plan:

- **P**roblem: context and what was at stake.
- **R**ole: your own decision and actions ("I", not "we").
- **O**ptions: what else you considered and why you rejected it.
- **O**utcome: evidence you can state (latency, error rate, TPS, time saved, incident duration).
- **F**ollow-up: what you changed afterwards (monitoring, tests, process).

| Story | What it must contain |
| --- | --- |
| **Production incident** | Symptom, how you detected it (alert, logs, thread or heap dump), root cause, the fix, and the prevention you added |
| **Performance or TPS improvement** | Before and after numbers, what you measured, the change (query fix, N+1, caching, pagination, async, index) |
| **Architecture trade-off** | Options considered, why you chose one, what you gave up, whether you would choose it again |
| **Disagreement (team or client)** | The conflict, how you used data or a prototype to resolve it, the outcome and the relationship afterwards |

Fill-in skeleton (about two minutes spoken): *"Context: ... The problem was ... My role was ... I considered A and B. I chose A because ... The result was <measured outcome>. Afterwards I ... If I did it again I would ..."*

> [!TIP]
> If you do not have a production incident, use the closest honest equivalent: a bug found in testing, a near miss, a performance problem in staging. Never fabricate an outage; follow-up questions will expose it.

## Interview questions

````qa
Q: Explain your current project.
A: Give a 90-second structure: the business problem and users, the scale, the architecture in one pass (frontend, services, data, messaging, deployment), then your specific role and one or two decisions you owned. Offer to go deeper on any component. Draw the diagram while you talk.

Q: What was the most challenging technical problem you solved?
A: Use the PROOF structure with a real problem: the context and stakes, your diagnosis method (metrics, logs, dumps), the options and why you chose your fix, the measured outcome and the preventive follow-up.

Q: Tell me about a production issue you handled and what you changed afterwards.
A: Describe the symptom and detection, how you contained it (rollback, flag, scale), the root cause analysis, the permanent fix and the preventive actions: alerting, tests, runbook, design changes. Show calm, ownership and learning.

Q: Why did you choose this architecture or technology?
A: State the requirement that drove it, the alternatives considered, the trade-off accepted and any evidence that it worked. If the choice was not yours, explain the reasoning you understood and what you would revisit.

Q: How did you improve performance in your project?
A: Say what you measured first (profiling, p99 latency, query plans, APM), the bottleneck found (N+1, missing index, chatty calls, serialization), the change and the before and after numbers, plus how you prevented regression (load test, alert).

Q: What would you change about your project's architecture today?
A: A thoughtful, honest answer naming a real limitation (coupling, missing observability, a shared database, a slow pipeline), why it matters, and the incremental path you would take to improve it.
````

## Knowledge check

````quiz
Q: Which PROOF element shows your own contribution?
- Problem
+ Role
- Outcome
- Options
E: "I decided and did" is what the interviewer is checking.

Q: Which outcome statement is strongest?
- It became much faster
+ p99 latency dropped from 1.8 s to 400 ms after fixing the N+1 query (example format)
- Everyone was happy
- The team worked hard
E: Evidence with before and after numbers (use your own real ones).

Q: You never had a production outage. What do you do?
- Invent one
+ Use the closest honest equivalent such as a staging failure or near miss
- Say you are perfect
- Skip the question
E: Follow-ups expose fabricated stories.
````

## Quick revision

- Brief + diagram + four PROOF stories. Real facts only.
- Trace one request end to end; know every arrow's failure behaviour.
- Evidence beats adjectives: numbers, alerts, dumps, before/after.
- **Trap:** saying "we" for everything; interviewers want your decisions.
