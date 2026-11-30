---
id: llm-fundamentals-for-developers
title: LLMs and Copilot for developers: what they are and how they fail
subject: ai
group: foundations
order: 1
level: Core
frequency: high
tags: llm, large language model, copilot, github copilot, tokens, context window, temperature, embeddings, hallucination, prompt, tool calling, ai tools
summary: A developer-level mental model of large language models: tokens, context, why they hallucinate, the knobs that matter, and what AI coding assistants like GitHub Copilot actually do and where their limits are.
---

## What it is and why it exists

A **large language model (LLM)** is a neural network trained on huge amounts of text and code to **predict the next token** given the tokens so far. Everything else (answering questions, writing code, summarising) emerges from doing that prediction repeatedly. It does not look things up or "know" facts the way a database does: it produces the most plausible continuation, which is often correct and sometimes **confidently wrong**.

**AI coding assistants** such as GitHub Copilot wrap an LLM inside your editor: they send a prompt built from your code context (current file, nearby files, comments, your chat question) to a model and show the completion or answer. Treat them as a very fast, very well-read **junior pair-programmer who never says "I'm not sure"**.

## The vocabulary you must know

| Term | Meaning | Why it matters |
| --- | --- | --- |
| **Token** | A sub-word chunk of text (roughly 3 to 4 English characters; code splits differently) | You pay and wait **per token**; limits are in tokens |
| **Context window** | Maximum tokens the model can consider (prompt + response) | Long files or chats get truncated; quality drops with irrelevant context |
| **System / user prompt** | Instructions that set behaviour / the actual request | Prompt design is the main lever you control |
| **Temperature / top-p** | Randomness of token choice (low = focused, high = varied) | Low for code and extraction; the same prompt can still give different outputs |
| **Embedding** | A vector that represents the meaning of text | Basis for semantic search and RAG |
| **Hallucination** | Fluent but false or invented output (fake APIs, wrong facts, invented citations) | The main reason AI code must be verified |
| **Knowledge cutoff** | The model only knows data up to its training date | It may suggest deprecated APIs or miss new releases |
| **Tool / function calling** | The model asks your code to run a function and uses the result | The basis of agents (see the agents topic) |
| **Structured output** | Constrain the reply to a JSON schema | Makes LLM output safe to parse in code |
| **Fine-tuning** | Further training on your data | Costly; usually RAG or good prompts come first |

## Internal working in one picture

```mermaid
flowchart LR
  P["Your prompt text"] --> T["Tokenizer"]
  T --> M["Transformer model<br/>(attention over all tokens in context)"]
  M --> N["Probabilities for the next token"]
  N --> S["Sample one token<br/>(temperature, top-p)"]
  S -- "append and repeat" --> M
  S --> O["Streamed answer"]
```

Key consequences for developers:

- The API is **stateless**: a chat only "remembers" because the application **re-sends the whole conversation** each turn. Your app owns the memory, and the cost grows with its length.
- **Latency and cost scale with tokens** in and out. Cap output length, trim context, cache repeated prefixes.
- **Non-deterministic:** do not write tests that expect an exact string. Test properties (valid JSON, contains the required fields, passes a rubric).
- **No ground truth inside the model.** For company data or current facts, supply the evidence in the prompt (RAG) rather than hoping the model remembers.

## What Copilot-style tools are good and bad at

**Good at:** boilerplate, repetitive patterns, unit-test scaffolding, regex/SQL drafts, translating between languages, explaining unfamiliar code, generating documentation, first drafts you will review.

**Bad at:** knowing your project's invariants, security and concurrency subtleties, recent library versions, performance under load, and saying when it is guessing.

**Productive habits:** give clear context and constraints (language version, framework version, style), ask for small units, ask it to explain its choices, request tests, and always read and run what it gives you (see the verification topic).

**Risks to name in an interview:** hallucinated APIs, outdated or insecure code, subtle logic bugs, licence and IP concerns, leaking secrets or proprietary code into a tool your company has not approved, and over-trust leading to code nobody understands.

## Interview questions

````qa
Q: What are LLMs and how do tools like Copilot use them?
A: An LLM is a neural network trained to predict the next token in text and code. Copilot builds a prompt from your editor context (open files, comments, chat question), sends it to the model and returns a suggested completion or answer. The output is a plausible continuation, not a verified fact, so the developer remains responsible for correctness.

Q: What is a hallucination and how do you reduce it?
A: A fluent but incorrect or invented output, such as a method that does not exist. Reduce it by giving the model accurate context (RAG), constraining the output format, using low temperature for code, asking it to cite sources, and above all verifying with compilation, tests and documentation.

Q: What are tokens and the context window and why do they matter?
A: Tokens are the sub-word units the model reads and writes; the context window is the maximum number of tokens it can consider in one request. They determine cost, latency and how much code or conversation fits, so long inputs must be trimmed or retrieved selectively.

Q: Why are LLM APIs described as stateless?
A: The model does not retain earlier requests. To continue a conversation the application sends the relevant history again with each call, so the application controls memory and cost.

Q: What does temperature do?
A: It controls randomness when choosing the next token. Low values produce more deterministic, focused output (better for code and extraction); high values produce more varied, creative output. Even at low temperature output can vary.

Q: RAG vs fine-tuning?
A: RAG retrieves relevant documents at question time and puts them in the prompt, so data stays current, access-controlled and cheap to update. Fine-tuning changes the model's weights to teach style or tasks; it is costlier, goes stale and is not a good way to inject frequently changing facts.

Q: How would you use AI tools responsibly on a team?
A: Use approved tools and keep secrets and sensitive code out of prompts, review AI-generated code like any pull request, require tests and static analysis, record where AI was used for significant changes, and keep humans accountable for design and correctness.

Q: Can AI-generated code introduce licence or security issues?
A: Yes. It may reproduce patterns resembling licensed code, use vulnerable constructs (SQL concatenation, weak crypto) or outdated libraries, so run licence and dependency scanners, SAST and review before merging.
````

## Knowledge check

````quiz
Q: Why does a chatbot built on an LLM API need to resend previous messages?
- The model stores nothing about you
+ The API is stateless, so the application must include the history in each request
- The model forgets after one word
- To increase temperature
E: Conversation memory lives in the application, which also determines cost.

Q: Which setting is most appropriate for generating code?
- High temperature
+ Low temperature
- Maximum context only
- Fine-tuning every time
E: Lower randomness gives more consistent output, though results still need verification.

Q: An assistant suggests `list.stream().toImmutableList()`. What should you do?
- Trust it, it is from an AI
+ Check the official API; it may be a hallucinated method
- Assume the compiler will fix it
- Add it to a test
E: Verify against documentation and compile; hallucinated APIs are common.
````

## Quick revision

- LLM predicts the next token; tokens drive cost, latency and limits; context window is finite.
- API is stateless; output is non-deterministic; hallucination is plausible-but-false.
- RAG for current/private data; fine-tuning for style or behaviour.
- Copilot = fast junior pair-programmer: review everything, protect secrets.
- **Trap:** treating fluent output as correct output.
