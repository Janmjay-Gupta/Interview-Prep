---
id: sdlc-agile-roles
title: SDLC stages, team roles and Agile frameworks
subject: career
group: behavioural
order: 2
level: Core
frequency: high
tags: sdlc, agile, scrum, kanban, waterfall, safe, devops, roles, definition of done, sprint, product owner, scrum master, user story, retrospective
summary: The software development life cycle phases and who does what in each, waterfall versus Agile, how Scrum and Kanban actually work, and the answers that show you have lived it rather than memorised it.
---

## What it is and why it exists

The **SDLC (software development life cycle)** is the sequence of activities that takes an idea to running, maintained software. Different **process models** arrange those activities differently. Interviewers ask this to see whether you understand how your work fits into delivery, not to hear a textbook list.

## SDLC stages and typical roles

```mermaid
flowchart LR
  A["1 Requirements<br/>and planning"] --> B["2 Design"]
  B --> C["3 Implementation"]
  C --> D["4 Testing"]
  D --> E["5 Deployment"]
  E --> F["6 Maintenance<br/>and operations"]
  F -. "feedback" .-> A
```

| Stage | What happens | Typical roles |
| --- | --- | --- |
| **Requirements / planning** | Understand the problem, users, scope, constraints; feasibility, estimates, roadmap | Product owner / product manager, business analyst, stakeholders, architect |
| **Design** | Architecture, API and data design, UX, technology choices, risk analysis, design reviews | Architect, tech lead, senior developers, UX designer |
| **Implementation** | Write code, unit tests, code reviews, branching and CI | Developers, tech lead |
| **Testing** | Unit, integration, system, performance, security and acceptance testing | QA/test engineers, developers, security team |
| **Deployment** | Build pipeline, environments, release, rollout and rollback strategy | DevOps/platform engineers, release manager, developers |
| **Maintenance / operations** | Monitoring, incidents, bug fixes, enhancements, support | Developers, SRE/support, product owner |

## Process models

| Model | Idea | Good for | Weakness |
| --- | --- | --- | --- |
| **Waterfall** | Phases in strict sequence, each signed off | Stable, well-understood requirements, regulated work | Late feedback; changes are costly |
| **V-model** | Waterfall with a test phase planned for each design phase | Safety-critical systems | Rigid |
| **Iterative / incremental** | Build in slices, refine | Reducing risk early | Needs good architecture |
| **Agile** | Short cycles, working software, continuous feedback, embrace change | Evolving requirements | Needs discipline and engaged stakeholders |
| **DevOps** | Dev and ops collaborate; CI/CD, automation, monitoring | Frequent, reliable releases | Cultural and tooling investment |

**Agile** values (the Agile Manifesto): individuals and interactions, working software, customer collaboration and responding to change over processes, documentation, contracts and plans.

## Scrum

- **Roles:** **Product Owner** (owns the product backlog and priorities, the "what" and "why"), **Scrum Master** (coaches the team on Scrum, removes impediments, protects the process), **Developers** (the self-organising team that builds the increment, including testers and designers).
- **Events:** the **Sprint** (a fixed time-box, usually 1 to 4 weeks) containing **Sprint Planning**, the **Daily Scrum** (15 minutes), the **Sprint Review** (demo and feedback to stakeholders) and the **Sprint Retrospective** (how to improve the way of working).
- **Artifacts:** **Product Backlog**, **Sprint Backlog**, and the **Increment** (usable, potentially releasable work), with commitments: Product Goal, Sprint Goal and **Definition of Done**.
- **User stories** ("As a <user> I want <goal> so that <benefit>") with **acceptance criteria**; **story points** estimate relative effort; **velocity** is the points completed per sprint, used for forecasting, not for judging people.
- **Definition of Done vs acceptance criteria:** DoD is a team-wide quality checklist for every item (code reviewed, tests passing, deployed to test, documented); acceptance criteria are specific to one story.

## Kanban and scaling frameworks

- **Kanban:** visualise work on a board, **limit work in progress (WIP)**, manage flow and cycle time; continuous delivery with no fixed sprints. Suits support and operations work.
- **Scrum vs Kanban:** Scrum has time-boxed sprints, defined roles and commitment per sprint; Kanban has continuous flow, WIP limits and fewer prescribed roles.
- **Others to recognise:** **XP** (extreme programming: TDD, pair programming, continuous integration), **SAFe** (Scaled Agile Framework, for coordinating many teams, with planning increments), **LeSS**, **SAFe vs Scrum of Scrums** for scaling.

## How to answer with experience

Describe **your** team's reality: sprint length, how stories are refined and estimated, your Definition of Done, how you do code review, CI/CD and release, and one thing the retrospective improved. Real details beat definitions.

## Interview questions

````qa
Q: What are the stages of the SDLC and the roles in each?
A: Requirements and planning (product owner, business analyst), design (architect, tech lead), implementation (developers), testing (QA and developers), deployment (DevOps and release engineers) and maintenance (developers, support, SRE), with feedback looping back into requirements. In Agile teams these stages repeat in every short iteration instead of happening once in sequence.

Q: Waterfall vs Agile?
A: Waterfall completes each phase fully before the next and delivers at the end, suiting stable, well-defined requirements but giving late feedback. Agile delivers working software in short iterations with continuous feedback and the ability to change direction, suiting evolving requirements.

Q: Explain Scrum and its roles and ceremonies.
A: Scrum is an Agile framework with time-boxed sprints. Roles: Product Owner (backlog and priorities), Scrum Master (process coach, removes impediments) and the Developers. Events: sprint planning, daily scrum, sprint review and retrospective. Artifacts: product backlog, sprint backlog and the increment, with a Definition of Done.

Q: What is the difference between Scrum and Kanban?
A: Scrum uses fixed-length sprints with commitment, defined roles and ceremonies. Kanban is a continuous flow system that visualises work, limits work in progress and optimises cycle time, with no prescribed roles or iterations.

Q: What is the Definition of Done?
A: A shared checklist of quality criteria every backlog item must meet to count as complete, for example reviewed, tested, documented, deployed to a test environment and accepted. It prevents "done but not really" work.

Q: What are story points and velocity?
A: Story points are a relative estimate of the effort, complexity and uncertainty of a story. Velocity is the number of points a team completes per sprint, used to forecast capacity; it should not be used to compare or pressure teams.

Q: What happens in a retrospective and have you seen it change anything?
A: The team reflects on what went well, what did not and what to improve, and agrees a small number of actions. Give a real example such as adding a code-review SLA, improving test automation or splitting stories smaller.

Q: How do DevOps and CI/CD fit into the SDLC?
A: They automate build, test and deployment so delivery is frequent and reliable, shorten feedback loops, and extend the team's responsibility to running the software with monitoring and rollback.

Q: How do you handle changing requirements mid-sprint?
A: Protect the sprint goal: discuss with the product owner, add the change to the backlog and prioritise it, and only swap scope in the sprint if it is more important and the team agrees, otherwise handle it next sprint. Emergencies may justify an agreed exception.
````

## Knowledge check

````quiz
Q: Who decides the priority of backlog items in Scrum?
- Scrum Master
- Tech lead
+ Product Owner
- QA lead
E: The Product Owner owns the product backlog and its ordering.

Q: Which practice is central to Kanban?
- Fixed two-week sprints
+ Limiting work in progress
- Daily estimation poker
- A mandatory Scrum Master
E: WIP limits expose bottlenecks and improve flow.

Q: What does the Definition of Done apply to?
- Only the most important story
+ Every item the team delivers
- Only bugs
- Only the sprint demo
E: It is a team-wide quality standard.
````

## Quick revision

- SDLC: requirements, design, implementation, testing, deployment, maintenance, with feedback.
- Waterfall (sequential) vs Agile (iterative); DevOps (automation, ownership).
- Scrum: PO, SM, Developers; sprint, planning, daily, review, retro; backlog, increment, DoD.
- Kanban: flow and WIP limits. Story points are relative; velocity forecasts.
- **Trap:** reciting definitions without describing your own team's practice.
