---
id: angular-change-detection
title: Angular change detection, OnPush and signals
subject: angular
group: core
order: 1
level: Core
frequency: high
tags: angular, change detection, onpush, zone.js, signals, markforcheck, trackby, async pipe, performance, expressionchangedafterithasbeenchecked
summary: How Angular decides when to re-render, what OnPush changes, the exact triggers that re-check an OnPush component, and the template habits that kill performance.
---

## What it is and why it exists

**Change detection (CD)** is how Angular keeps the DOM in sync with component state. After something may have changed, Angular walks the component tree **top-down**, re-evaluates each template's bindings and updates the DOM where values differ.

## Internal working

- **Zone.js** patches browser async APIs (events, `setTimeout`, XHR/fetch, promises). When any of them completes, Zone.js tells Angular "something may have changed", and Angular runs CD over the whole tree.
- **Default strategy:** every component is checked on every CD pass. Simple, but with a large tree and many bindings, every click or timer re-checks everything.
- **`OnPush` strategy:** a component (and its subtree) is **skipped** unless it is marked dirty. This is a major performance lever and also a correctness contract: *treat inputs as immutable*.

```mermaid
flowchart TD
  E["Async event completes<br/>(Zone.js notifies Angular)"] --> R["Root component checked"]
  R --> A["Child A: Default, always checked"]
  R --> B["Child B: OnPush, clean"]
  B -. "skipped, with its whole subtree" .-> X["Grandchildren not checked"]
  R --> C["Child C: OnPush, dirty (input reference changed)"]
  C --> D["Checked, then its children"]
```

### What marks an OnPush component dirty

1. An **`@Input()` reference changes** (a new object or array, not a mutation of the same one).
2. An **event handler fires** in the component's template (or a child's).
3. The **`async` pipe** receives a new value (it calls `markForCheck`).
4. You call **`ChangeDetectorRef.markForCheck()`** or `detectChanges()`.
5. A **signal** read in the template changes (signals notify the specific view).

```ts
@Component({
  selector: 'app-order-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (o of orders(); track o.id) {
      <app-order-row [order]="o" />
    } @empty { <p>No orders</p> }
    <p>Total: {{ total() }}</p>`,
})
export class OrderListComponent {
  private api = inject(OrderService);
  orders = toSignal(this.api.orders$, { initialValue: [] });     // observable to signal
  total = computed(() => this.orders().reduce((s, o) => s + o.amount, 0));
}
```

> [!TRAP]
> With OnPush, `this.items.push(x)` on an `@Input` array does **not** update the child, because the reference is unchanged. Pass a new array: `this.items = [...this.items, x]`.

## Signals

**Signals** (`signal()`, `computed()`, `effect()`) are reactive values that track who reads them, so Angular can update only the affected views instead of re-checking whole trees. They are Angular's direction for fine-grained reactivity; recent versions also work toward **zoneless** change detection that does not need Zone.js. Check which APIs are stable in your Angular version before claiming them in an interview.

## Performance habits

- Prefer **OnPush + immutable data** (or signals) for list-heavy and leaf components.
- **Never call methods or build objects in templates** (`{{ compute(x) }}`, `[style]="{...}"`): they run on every CD pass. Use `computed`, pure pipes or precomputed fields.
- Use **`track`** (`@for ... track item.id`) or `trackBy` with `*ngFor` so the DOM nodes of unchanged items are reused.
- **Pure pipes** run only when their input reference changes; impure pipes run on every pass.
- Use the **`async` pipe** (or `toSignal`) to subscribe and unsubscribe automatically.
- Lazy-load routes, and use `@defer` for heavy below-the-fold components.
- **`ExpressionChangedAfterItHasBeenCheckedError`** (dev mode) means a binding's value changed *during* a CD pass, typically a child changing parent state in a lifecycle hook. Fix the data flow rather than silencing it with `setTimeout`.

## Interview questions

````qa
Q: How does Angular change detection work?
A: Zone.js notifies Angular when asynchronous work (events, timers, HTTP) completes. Angular then walks the component tree from the root, comparing each template binding with its previous value and updating the DOM for changes. With the Default strategy every component is checked each pass.

Q: What is OnPush and when is an OnPush component re-checked?
A: A strategy where the component is checked only when marked dirty: an `@Input` reference changes, an event originates in its template, an `async` pipe emits, a signal it reads changes, or `markForCheck()`/`detectChanges()` is called. It reduces work but requires immutable updates.

Q: Why does my OnPush child not update when I push to an array input?
A: OnPush compares input references. Mutating the same array leaves the reference unchanged, so the component is not marked dirty. Create a new array or use signals/immutable updates.

Q: What are signals and how do they differ from RxJS observables?
A: Signals are synchronous reactive values that always hold a current value and let Angular know exactly which views depend on them, enabling fine-grained updates. Observables model asynchronous streams over time (events, HTTP) with powerful operators. They interoperate through `toSignal` and `toObservable`.

Q: How do you optimise rendering of a large list?
A: Use OnPush, `track`/`trackBy` so DOM nodes are reused, avoid method calls in templates, paginate or use virtual scrolling (CDK), and keep row components small and pure.

Q: What causes ExpressionChangedAfterItHasBeenCheckedError?
A: A value used in a template changes after Angular has already checked it in the same pass, often because a child modifies parent state in `ngOnInit`/`ngAfterViewInit`. Restructure so data flows downwards, or trigger a new cycle deliberately.

Q: Pure vs impure pipes?
A: A pure pipe re-runs only if its input reference changes, so it is cheap and predictable. An impure pipe runs on every change detection pass, which is expensive and best avoided.
````

## Knowledge check

````quiz
Q: An OnPush child receives `[items]="list"`. The parent calls `list.push(x)`. What happens?
- The child updates
+ The child does not update because the reference is unchanged
- Angular throws an error
- The child is destroyed
E: OnPush looks at input reference changes, so use an immutable update.

Q: Which does NOT mark an OnPush component dirty?
- A click handler in its template
- An `async` pipe emission
+ A mutation inside an input object
- A call to `markForCheck()`
E: Mutating without changing the reference is invisible to OnPush.

Q: Why avoid `{{ calculate(x) }}` in templates?
+ The method runs on every change detection pass
- Methods are not allowed in templates
- It breaks the async pipe
- It disables OnPush
E: Use computed values or pure pipes instead.
````

## Quick revision

- Zone.js triggers a top-down check. Default checks all; OnPush checks only when dirty.
- OnPush triggers: input reference change, template event, async pipe, `markForCheck`, signal change.
- Immutable updates, `track`, no template method calls, pure pipes, lazy loading.
- **Trap:** mutating an array passed to an OnPush child.
