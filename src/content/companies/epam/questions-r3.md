---
page: round-3-questions
title: Round 3 questions
order: 4
---

## Managerial and project round (MR) questions reported by your friend

All 22 questions are kept. Technical scenarios link to the design topics; behavioural ones link to the structured outlines.

| # | Question | Study here |
| --- | --- | --- |
| 1 | How will you prevent a lot of requests coming to your service | [resilience patterns](/topic/resilience-patterns) |
| 2 | Faster response for prime VIP consumers and general speed for the rest | [resilience patterns](/topic/resilience-patterns) |
| 3 | Deploy a feature only for a set of VIP users when you cannot roll back immediately | [devops docker k8s cicd](/topic/devops-docker-k8s-cicd), [scenario playbook](/topic/scenario-playbook) |
| 4 | Personal details, address and payment services in registration: what if payment fails | [distributed consistency](/topic/distributed-consistency), [scenario playbook](/topic/scenario-playbook) |
| 5 | How will you notify the user about the failed payment, and what does the application status look like | [distributed consistency](/topic/distributed-consistency) |
| 6 | Will you save the user's details forever | [distributed consistency](/topic/distributed-consistency) |
| 7 | If any one service fails, does it impact the others and why | [resilience patterns](/topic/resilience-patterns) |
| 8 | Two different people with the same name try to register: how do you tell them apart | [distributed consistency](/topic/distributed-consistency) |
| 9 | Your manager says your code quality has been bad since you joined and your team lead is unavailable | [managerial answers](/topic/managerial-answers) |
| 10 | Working with the team and being answerable to leadership in a senior or managerial role | [managerial answers](/topic/managerial-answers) |
| 11 | How will you deal with strange team members and clients | [managerial answers](/topic/managerial-answers) |
| 12 | Handling a feature deployment delay and justifying it to leadership | [managerial answers](/topic/managerial-answers) |
| 13 | What is the riskiest career move you have taken | [managerial answers](/topic/managerial-answers) |
| 14 | As a senior developer, how do you estimate a feature | [managerial answers](/topic/managerial-answers), [design framework](/topic/design-framework) |
| 15 | Which AWS features are you familiar with and which have you used | [devops docker k8s cicd](/topic/devops-docker-k8s-cicd) |
| 16 | A feature will take a year but your manager wants it in a few weeks | [managerial answers](/topic/managerial-answers) |
| 17 | How do you work under pressure | [managerial answers](/topic/managerial-answers) |
| 18 | Your goal or vision for the next five years | [managerial answers](/topic/managerial-answers) |
| 19 | Which three things do you choose: systems and architecture, development, leading a team | [managerial answers](/topic/managerial-answers) |
| 20 | What are you expecting from EPAM | [managerial answers](/topic/managerial-answers) |
| 21 | What mode of working would you prefer | [managerial answers](/topic/managerial-answers) |
| 22 | What kinds of projects are you interested in | [managerial answers](/topic/managerial-answers) |

## One extra item reported elsewhere

In another candidate's Round 3, the interviewer gave Java code to **review** and expected comments such as unsafe nested `if`s without null checks. Practise with the [code-review checklist](/topic/code-review-checklist).

## Tips

````qa
Q: How do I answer the payment-failure follow-up "will we save his details forever?"
A: No. Keep incomplete applications for a defined period, tell the user, then purge or anonymise them under a retention policy. Meanwhile the application has an explicit status such as PAYMENT_FAILED so the user can retry safely. See the distributed consistency topic.

Q: What should I have ready before Round 3?
A: A project diagram you can draw from memory, four PROOF stories (incident, performance, trade-off, disagreement), the eight-step design framework, and honest answers for the career and behavioural questions.
````
