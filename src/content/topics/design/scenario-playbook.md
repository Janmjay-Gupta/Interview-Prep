---
id: scenario-playbook
title: Scenario playbook: answers to the reported Round 3 technical scenarios
subject: design
group: scenarios
order: 2
level: Advanced
frequency: high
tags: scenarios, rate limiting, vip, feature flag, payment failure, service failure, identity, round 3, project design
summary: A compact answer shape for each technical scenario your friend reported from Round 3, each pointing to the topic with the full depth.
---

## How to answer a scenario question

Use four beats: **clarify the constraint, name the pattern, explain how it works in your stack, state the trade-off or failure you would watch.** Keep to about two minutes, then invite follow-ups. The full mechanisms live in the linked topics.

## Interview questions

````qa
Q: How will you prevent a lot of requests from coming to your service?
A: Clarify who the traffic is (clients, bots, a retry storm). Layer the defence: CDN/WAF for abuse, a gateway rate limiter (token bucket per API key with Redis so limits hold across pods, 429 with Retry-After), autoscaling of stateless services, caching, bounded queues and backpressure, plus timeouts and circuit breakers for dependencies. Trade-off: limits can reject legitimate bursts, so size them from measured traffic and give clients clear retry guidance. Depth: Resilience topic.

Q: How will you implement a faster response for prime VIP consumers and a general speed for the rest?
A: Identify the tier at the gateway from a token claim, then apply higher rate limits, route VIP traffic to dedicated capacity or a separate bulkhead and use priority queues for async work. Keep a guaranteed minimum for the general tier so it is not starved. Trade-off: reserved capacity may sit idle. Depth: Resilience topic.

Q: How will you deploy a feature for only a particular set of VIP users when you cannot roll back immediately?
A: Deploy the code with the feature flag off, keep schema changes backward compatible (expand, migrate, contract), enable the flag for a VIP segment or a small percentage, watch error rates and latency, and widen gradually. The flag is the kill switch, so disabling it is an instant rollback with no redeploy. Trade-off: flag debt and testing both paths. Depth: Delivery topic.

Q: Personal details, address and payment services handle registration. What do you do if payment fails?
A: Model an explicit application status: details are saved as PENDING_PAYMENT, a failed payment sets PAYMENT_FAILED with a stable error code and whether it is retryable. The user retries against the same application with an idempotency key so they are not charged twice, and a notification event informs them. Earlier services have already committed their local data, so compensation is only needed for steps that must be undone. Depth: Distributed consistency topic.

Q: How do you notify the user about the failed payment and what does their application status look like?
A: Publish a PaymentFailed event to a notification service for email or SMS and show the status in the UI: "Payment failed, your details are saved, retry within N days". The API returns an error code and a user-safe message rather than a stack trace.

Q: Will you save the user's details forever?
A: No. Apply a retention policy: keep incomplete applications for a defined period (for example 30 days), tell the user, then purge or anonymise them. This limits storage and privacy risk and meets data-protection expectations. Keep only what is necessary.

Q: If any one of the services fails, will it impact the other services, and why?
A: In a synchronous chain, yes: callers wait, threads and connections are exhausted and the failure cascades. With timeouts, circuit breakers, bulkheads, fallbacks and asynchronous events, the other services keep working and the failed one catches up when it recovers. Depth: Resilience topic.

Q: Two different people with the same name try to register. How do you identify them as different?
A: A name is not an identity. Generate a surrogate id for each account and enforce uniqueness on verified attributes such as email, phone or a government id through a database unique constraint, so concurrent attempts cannot both succeed. Name plus date of birth can support matching suggestions but never primary identity. Depth: Distributed consistency topic.

Q: Explain your project's design choices.
A: For each major choice (database, messaging, caching, service boundaries) state the options considered, why you chose one, what it cost and what evidence supports it (latency, load, incident). Prepare this with the Project story kit.
````

## Knowledge check

````quiz
Q: Which are the four beats of a good scenario answer?
- Definition, example, code, summary
+ Clarify the constraint, name the pattern, explain how it works, state the trade-off
- Problem, solution, tools, conclusion
- Requirements, database, API, deployment
E: Structure shows senior thinking: constraint, pattern, mechanism, then what it costs.

Q: A feature must be released only to VIP users and you cannot roll back quickly. What is the strongest part of the answer?
- Deploy on Friday night
+ A feature flag as the kill switch, with backward-compatible schema changes and a gradual rollout
- A full blue-green switch
- Ask the VIPs to avoid the feature
E: Disabling the flag is an instant rollback without a redeploy.

Q: One of three registration services fails. When do other services stay unaffected?
- Never, failures always cascade
+ When calls have timeouts, circuit breakers and fallbacks, or are decoupled by events
- Only if all use the same database
- Only with more retries
E: Containment patterns stop the failure spreading.
````

## Quick revision

- Four beats: constraint, pattern, how it works, trade-off.
- Rate limit: token bucket + Redis + 429; VIP: separate limits and capacity; flag: dark deploy + kill switch.
- Payment failure: status model, retry with idempotency key, retention TTL.
- Failure isolation: timeouts, breakers, bulkheads, events.
- **Trap:** answering only the happy path of the scenario.
