---
id: integrating-ai-agents
title: Integrating an AI agent into an existing application
subject: ai
group: applied
order: 1
level: Advanced
frequency: high
tags: ai agent, agent loop, tool calling, guardrails, human in the loop, prompt injection, observability, evaluation, mcp, llm integration, architecture, scenario
summary: A scenario-ready answer to "how would you integrate a new AI agent into your application": choosing the right level of AI, the architecture, the tool and guardrail design, failure handling, security, cost, testing and rollout. Includes a runnable agent-loop simulation.
---

## What it is and why it exists

An **AI agent** is an LLM running in a loop: it decides an **action** (call a tool, search, ask a question), your code executes it, the **observation** is fed back, and it repeats until it can answer. That lets it do multi-step tasks ("find the customer's order, check the policy, draft a refund request") instead of just generating text.

Interviewers asking "how would you integrate an AI agent into your application?" want to hear **engineering discipline**, not enthusiasm: scope, architecture, safety, failure handling and measurement.

## Step 0: decide how much AI you actually need

| Level | When | Example |
| --- | --- | --- |
| Plain LLM call | Single-step text task | Summarise a ticket, classify a message |
| **RAG** | Answer from your documents | Support knowledge-base Q&A |
| **Agent with tools** | Multi-step work that reads or changes systems | Triage a ticket, look up the order, propose an action |

Start at the **lowest** level that meets the need and define a **success metric** (resolution rate, handling time, accuracy on a test set). An agent adds cost, latency, non-determinism and security surface, so use one only where tools and multi-step reasoning are really required.

## Architecture

```mermaid
flowchart LR
  U["User / UI"] --> API["Your backend API<br/>auth, rate limit"]
  API --> AG["Agent service<br/>(orchestrator)"]
  AG <--> LLM["LLM provider API"]
  AG --> TG["Tool gateway<br/>allow-list, authz, validation"]
  TG --> T1["Orders service"]
  TG --> T2["Search / RAG"]
  TG --> T3["Ticketing"]
  AG --> OBS["Logs, traces, token and cost metrics"]
  AG --> HITL["Human approval queue<br/>for risky actions"]
```

Principles:

- Keep the agent **behind your own service boundary**, with its own timeouts, retries and circuit breaker, so an LLM outage does not take down the app. Provide a **non-AI fallback** (the old workflow, or "search results only").
- Put every tool call through a **tool gateway** that authenticates, authorises, validates and logs.
- Expose tools through a clean contract. The **Model Context Protocol (MCP)** is an emerging open standard for exposing tools and data to agents; mention it as an option and check its current status before committing.

## Tool and guardrail design

- **Narrow, typed tools** with a JSON schema (`lookup_order(orderId)`), not "run any SQL" or "call any URL".
- **Least privilege and the user's identity:** the agent acts with the *user's* permissions (or less), never with a superuser key. Authorisation is enforced in the tool, not in the prompt.
- **Side effects need control:** read-only tools can run freely; writes (refunds, emails, deletes) require **idempotency keys**, validation and, for risky ones, **human approval**.
- **Budgets:** maximum steps, maximum tokens, wall-clock timeout and cost cap per request, so a confused agent cannot loop forever.
- **Validate output:** require structured output and parse it; reject and retry (bounded) on malformed responses.
- **Untrusted content:** anything the agent reads (emails, web pages, documents) can contain **prompt injection**. Never let such text change which tools are allowed or grant new permissions.

## Code you can run: an agent loop with guardrails

A scripted stand-in plays the LLM so the loop is deterministic. Watch the hallucinated tool get **denied**, the risky tool become **pending approval**, and the loop respect a **step budget**:

```java title="AgentLoopDemo.java" run
import java.util.*;
import java.util.function.Function;

public class AgentLoopDemo {
    // The tools the agent MAY use (an allow-list), with the smallest permissions that do the job
    static final Map<String, Function<String, String>> TOOLS = Map.of(
        "lookup_order", id -> "order " + id + " status=SHIPPED",
        "refund", id -> "refund issued for order " + id);
    static final Set<String> NEEDS_APPROVAL = Set.of("refund");     // side effects need a human
    static final int MAX_STEPS = 5;                                  // hard budget: no endless loops

    // Scripted stand-in for the LLM: given what happened so far, decide the next action.
    static String fakeModel(List<String> observations) {
        return switch (observations.size()) {
            case 0 -> "CALL lookup_order 42";
            case 1 -> "CALL delete_database now";                    // a hallucinated or malicious tool request
            case 2 -> "CALL refund 42";
            default -> "ANSWER Order 42 was shipped. A refund needs human approval.";
        };
    }

    public static void main(String[] args) {
        List<String> observations = new ArrayList<>();
        for (int step = 1; step <= MAX_STEPS; step++) {
            String action = fakeModel(observations);
            System.out.println("step " + step + ": model -> " + action);
            if (action.startsWith("ANSWER ")) { System.out.println("final answer: " + action.substring(7)); return; }

            String[] parts = action.split(" ", 3);
            String tool = parts[1], arg = parts[2];
            String observation;
            if (!TOOLS.containsKey(tool)) observation = "DENIED: '" + tool + "' is not an allowed tool";
            else if (NEEDS_APPROVAL.contains(tool)) observation = "PENDING_APPROVAL: a human must approve '" + tool + "' for " + arg;
            else observation = TOOLS.get(tool).apply(arg);
            System.out.println("        observation -> " + observation);
            observations.add(observation);
        }
        System.out.println("stopped: step budget exhausted");
    }
}
```

```output
step 1: model -> CALL lookup_order 42
        observation -> order 42 status=SHIPPED
step 2: model -> CALL delete_database now
        observation -> DENIED: 'delete_database' is not an allowed tool
step 3: model -> CALL refund 42
        observation -> PENDING_APPROVAL: a human must approve 'refund' for 42
step 4: model -> ANSWER Order 42 was shipped. A refund needs human approval.
final answer: Order 42 was shipped. A refund needs human approval.
```

## Failure handling, cost and observability

- **Resilience:** timeouts on every model and tool call, bounded retries with backoff and jitter, circuit breaker, fallback path. Make tool calls **idempotent** so a retry cannot duplicate an action.
- **Cost and latency:** cap tokens, cache repeated prompts and retrievals, use a smaller/cheaper model for simple steps, stream responses, move non-urgent work to async jobs.
- **Observability:** trace each step (prompt version, tool called, latency, tokens, outcome) with a correlation id; **redact PII and secrets** in logs; dashboards for success rate, cost per request, tool error rate, escalations.
- **Privacy and compliance:** know what data leaves your boundary, use approved providers and data-processing terms, and keep a data-retention policy.

## Testing and rollout

- **Evaluation set:** a golden set of real scenarios with expected tool sequences and acceptable answers; run it on every change to prompts, tools or models. Unit-test tools and the gateway conventionally; test the agent by properties and rubrics, not exact strings.
- **Rollout in stages:** shadow mode (the agent proposes, humans act and you compare), then assist mode (human approves), then limited autonomy for low-risk actions behind a **feature flag**, widening as metrics hold. Always keep a kill switch.

## A ready-made answer outline

"First I would clarify the use case and success metric and check whether a simple LLM call or RAG is enough. If an agent is justified, I would put it in a separate service behind our API with timeouts, a circuit breaker and a fallback, expose a small set of typed tools through a gateway that enforces the user's permissions, add budgets and human approval for risky actions, protect against prompt injection by treating retrieved content as untrusted, trace and evaluate it with a golden set, and roll it out behind a feature flag starting in shadow mode."

## Interview questions

````qa
Q: How would you integrate a new AI agent into your application?
A: Clarify the use case and success metric and choose the simplest AI level that works (LLM call, RAG, or agent with tools). Run the agent as a separate service behind our API with timeouts, retries, a circuit breaker and a non-AI fallback. Expose narrow typed tools through a gateway that enforces the user's permissions and validates inputs, add step, token and cost budgets, require human approval and idempotency for side effects, defend against prompt injection, instrument everything with traces and cost metrics, evaluate against a golden set and roll out gradually behind a feature flag starting in shadow mode.

Q: What is an AI agent and how does it differ from a plain LLM call?
A: A plain call produces one response. An agent runs a loop where the model chooses actions (tools), the system executes them and returns observations, and the model continues until it can answer, enabling multi-step tasks with access to systems.

Q: What guardrails would you add?
A: An allow-list of tools with typed schemas, least-privilege credentials tied to the user, input and output validation, maximum steps, tokens, time and cost, human approval for destructive or financial actions, idempotency keys on writes, prompt-injection defences, and monitoring with alerts.

Q: What is prompt injection and how do you defend against it?
A: Malicious or accidental instructions hidden in content the model reads (a web page, email or document) that try to override the system's rules. Defend by treating external content as untrusted data, separating it from instructions, never granting permissions based on it, restricting tools and scopes, validating outputs and keeping a human in the loop for risky actions.

Q: How do you test a non-deterministic agent?
A: Test tools and the gateway with normal unit and integration tests, and evaluate the agent on a golden dataset using assertions about tool choice, required fields and rubric-based scoring rather than exact text, repeated runs to measure variance, and regression comparison when prompts or models change.

Q: How do you control cost and latency?
A: Limit tokens and steps, cache embeddings and repeated prompts, retrieve only what is needed, use smaller models for simple steps, stream output, run long tasks asynchronously and track cost per request with budgets and alerts.

Q: What happens if the LLM provider is down or slow?
A: Calls time out, retries are bounded, a circuit breaker opens, and the application falls back to the existing non-AI path or a degraded response, so the core product keeps working.

Q: Why must authorization be enforced in the tool and not in the prompt?
A: Prompts are instructions the model may ignore or be tricked out of. Tools run in your code, so they can reliably check the user's permissions and refuse unauthorised actions regardless of what the model says.
````

## Knowledge check

````quiz
Q: The model asks to call a tool named `delete_database` that is not registered. What should the system do?
- Execute it, the model must know best
+ Deny it and return an error observation; only allow-listed tools run
- Retry until it works
- Ask the model to rename it
E: An allow-list prevents hallucinated or malicious tool requests from acting.

Q: Where should a refund over a threshold be approved?
- The model decides
+ A human approval step enforced by the tool gateway
- The prompt says "be careful"
- The user's browser
E: Risky side effects need explicit control in code, not in the prompt.

Q: Which rollout order is safest for a new agent?
- Full autonomy for everyone
+ Shadow mode, then human-approved assist mode, then limited autonomy behind a flag
- Only a load test
- Fine-tune it first
E: Gradual rollout with measurement and a kill switch limits the blast radius.
````

## Quick revision

- Agent = LLM in a loop: action, tool, observation, repeat. Use the simplest AI level that works.
- Separate service, timeouts and circuit breaker, non-AI fallback.
- Typed tools, allow-list, least privilege with the user's identity, authz in the tool, budgets, human approval, idempotency.
- Treat read content as untrusted (prompt injection). Trace, redact PII, evaluate with a golden set.
- Roll out: shadow, assist, limited autonomy, with a kill switch.
- **Trap:** securing the agent by writing "do not do bad things" in the prompt.
