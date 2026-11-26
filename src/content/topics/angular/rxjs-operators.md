---
id: rxjs-operators
title: RxJS: Observables and the flattening operators (switchMap, mergeMap, concatMap, exhaustMap)
subject: angular
group: core
order: 2
level: Core
frequency: high
tags: rxjs, observable, switchmap, mergemap, concatmap, exhaustmap, subject, behaviorsubject, cold, hot, unsubscribe, takeuntildestroyed, sharereplay
summary: What an Observable is versus a Promise, cold versus hot, the Subject family, how to avoid subscription leaks, and exactly when to use each flattening operator.
---

## What it is and why it exists

An **Observable** is a lazy **stream of values over time** that you subscribe to. **RxJS** provides the operators to transform and combine streams. Angular uses them in `HttpClient`, the router, reactive forms (`valueChanges`) and event handling.

| | Promise | Observable |
| --- | --- | --- |
| Values | exactly one | zero, one or many |
| Start | eager (runs immediately) | **lazy** (runs when subscribed) |
| Cancel | no | yes (`unsubscribe`) |
| Operators | `then` chaining | rich: `map`, `filter`, `debounceTime`, `switchMap` ... |
| Multiple consumers | shares one result | each subscription re-runs a **cold** observable |

**Cold vs hot:** a cold observable (`HttpClient.get`) starts a fresh execution per subscriber (two subscribes make two HTTP calls). A hot one (DOM events, Subjects) produces values regardless of subscribers. `shareReplay({ bufferSize: 1, refCount: true })` makes one HTTP call shared by many subscribers.

**Subjects** are both observer and observable: `Subject` (no replay), `BehaviorSubject` (holds and replays the **current value**, needs an initial value; typical for state in services), `ReplaySubject(n)` (replays last n), `AsyncSubject` (last value on complete).

## The flattening operators

A **higher-order observable** emits other observables (for example, each keystroke triggers an HTTP call). A flattening operator subscribes to the inner observables and decides what to do when a new one arrives while the previous one is still running:

| Operator | Behaviour with overlapping inner observables | Use for |
| --- | --- | --- |
| **`switchMap`** | **Cancels** the previous inner, keeps only the latest | Type-ahead search, route-param driven loads (only the latest matters) |
| **`mergeMap`** | Runs **all concurrently**, results in completion order | Independent parallel work (uploads), fire-and-forget |
| **`concatMap`** | **Queues**, runs one after another in order | Order-sensitive sequential saves |
| **`exhaustMap`** | **Ignores** new outer values while one inner is active | Login or "Pay" button (ignore double-clicks) |

```mermaid
flowchart LR
  subgraph switchMap
    S1["search 'a' request"] -. "cancelled" .-> S2["search 'ab' request"]
  end
  subgraph exhaustMap
    E1["click 1 request runs"] --> E2["click 2 ignored while running"]
  end
```

```ts
// Type-ahead: debounce, drop duplicates, cancel stale requests, survive errors
this.results$ = this.searchControl.valueChanges.pipe(
  debounceTime(300),
  map(q => q.trim()),
  distinctUntilChanged(),
  filter(q => q.length >= 2),
  switchMap(q => this.api.search(q).pipe(catchError(() => of([])))),   // catchError INSIDE so the outer stream survives
);
// template: @for (r of results$ | async; track r.id) { ... }
```

> [!TRAP]
> Using `mergeMap` for search lets slow old responses arrive **after** newer ones, showing stale results (a race). Use `switchMap`. Putting `catchError` on the **outer** pipe instead of the inner completes the whole stream after the first error.

## Avoiding subscription leaks

A subscription to a long-lived stream (a Subject, an interval, `valueChanges`) keeps the component alive after it is destroyed. Options, best first:

1. **`async` pipe** or `toSignal(obs$)`: subscribes and unsubscribes automatically.
2. **`takeUntilDestroyed()`** (Angular 16+) in the pipe: `this.obs$.pipe(takeUntilDestroyed()).subscribe(...)` (call it in an injection context or pass a `DestroyRef`).
3. `takeUntil(this.destroy$)` with a Subject completed in `ngOnDestroy`, or manual `unsubscribe()`.

`HttpClient` observables complete after one response, so they do not leak, but an unfinished request still runs unless unsubscribed.

## Other operators worth naming

`combineLatest` (latest of each stream), `forkJoin` (last value of each, after all complete: parallel HTTP calls), `withLatestFrom`, `zip`, `debounceTime`, `throttleTime`, `distinctUntilChanged`, `tap` (side effects), `retry`/`retryWhen` with backoff, `scan` (running accumulation), `shareReplay`.

## Interview questions

````qa
Q: What is an Observable and how does it differ from a Promise?
A: An Observable is a lazy stream that can emit many values over time and can be cancelled by unsubscribing, with a rich operator library. A Promise is eager, resolves a single value once and cannot be cancelled. Observables are cold by default: each subscription starts its own execution.

Q: Cold vs hot observables?
A: Cold observables create the producer per subscriber (HttpClient: two subscribers cause two requests). Hot observables share one producer and emit regardless of subscribers (DOM events, Subjects). Use `share`/`shareReplay` to make a cold one hot.

Q: switchMap vs mergeMap?
A: `switchMap` cancels the previous inner observable when a new value arrives, so only the latest result matters (search). `mergeMap` keeps all inner observables running concurrently and emits results as they arrive, with no ordering guarantee (parallel independent tasks).

Q: When would you use concatMap and exhaustMap?
A: `concatMap` when order matters and each operation must finish before the next starts (sequential saves). `exhaustMap` to ignore new triggers while one is in progress, such as preventing double submission of a login or payment.

Q: What is a BehaviorSubject and when do you use it?
A: A Subject that stores the latest value and emits it immediately to new subscribers. It is commonly used for shared state in services such as the current user or cart.

Q: How do you prevent memory leaks with subscriptions?
A: Prefer the `async` pipe or `toSignal`; otherwise use `takeUntilDestroyed()` or `takeUntil(destroy$)`, or unsubscribe in `ngOnDestroy`.

Q: forkJoin vs combineLatest?
A: `forkJoin` waits for all observables to complete and emits their last values once (parallel HTTP calls). `combineLatest` emits whenever any source emits, after each has emitted at least once, and continues as long as sources are alive.

Q: Where should catchError go in a switchMap pipeline?
A: Inside the inner observable, so a failed request is handled without terminating the outer stream; otherwise the whole stream completes on the first error.

Q: What does the async pipe do?
A: It subscribes to an observable or promise in the template, exposes the latest value, marks the view for check on emission and unsubscribes when the component is destroyed.
````

## Knowledge check

````quiz
Q: A search box fires a request per keystroke and you only care about the latest query. Which operator?
- `mergeMap`
- `concatMap`
+ `switchMap`
- `exhaustMap`
E: `switchMap` cancels the older request so stale responses never overwrite newer ones.

Q: Which operator prevents a user from submitting a payment twice by double-clicking?
- `switchMap`
- `mergeMap`
+ `exhaustMap`
- `concatMap`
E: It ignores new clicks while the current request is running.

Q: What does a `BehaviorSubject` do for late subscribers?
+ Emits the current value immediately
- Replays all past values
- Emits nothing until the next value
- Completes
E: It holds the latest value.
````

## Quick revision

- Observable: lazy, many values, cancellable, cold by default. Subject family: Behavior holds current value.
- switchMap (latest wins), mergeMap (parallel), concatMap (queue), exhaustMap (ignore while busy).
- `catchError` inside the inner stream. `async` pipe / `takeUntilDestroyed` to avoid leaks.
- **Trap:** `mergeMap` for search causes out-of-order stale results.
