---
id: angular-essentials
title: Angular essentials: components, communication, directives, pipes, services, forms and HTTP
subject: angular
group: core
order: 3
level: Core
frequency: medium
tags: angular, components, input, output, directives, pipes, lifecycle, dependency injection, reactive forms, interceptor, guards, routing, standalone, lazy loading
summary: The compact set of Angular concepts that actually come up: how components talk, the lifecycle hooks in order, directives and pipes, DI, forms, routing with guards, and HTTP interceptors.
---

## Components and communication

A **component** = a class + template + styles, with a selector. Modern Angular uses **standalone components** (no NgModule) that import what they need.

| Direction | Mechanism |
| --- | --- |
| Parent to child | `@Input()` (or signal `input()`) |
| Child to parent | `@Output()` with `EventEmitter` (or `output()`) |
| Parent reads child | `@ViewChild` / template reference variable |
| Unrelated components | **Shared service** holding state (`BehaviorSubject` or signal), or the router/query params |
| Deep trees | Service-provided state, not long chains of inputs |

```ts
@Component({ selector: 'app-price', standalone: true, template: `<button (click)="add.emit(sku)">Add {{ sku }}</button>` })
export class PriceComponent {
  @Input({ required: true }) sku!: string;
  @Output() add = new EventEmitter<string>();
}
```

## Lifecycle hooks (in order)

1. `constructor`: DI only; inputs are not set yet.
2. `ngOnChanges`: when an input changes (before `ngOnInit` the first time).
3. `ngOnInit`: once, after the first inputs; **put initialisation and data loading here**.
4. `ngDoCheck`: every CD pass (custom change detection).
5. `ngAfterContentInit` / `ngAfterViewInit`: projected content / the component's view is ready (safe to use `@ViewChild`).
6. `ngOnDestroy`: cleanup (unsubscribe, timers).

## Directives and pipes

- **Component** = directive with a template. **Structural directives** change the DOM layout (`@if`, `@for`, `@switch`, or the older `*ngIf`/`*ngFor`). **Attribute directives** change appearance or behaviour of an element (`[ngClass]`, custom `appHighlight`).
- Control flow blocks `@if/@for/@switch` (Angular 17+) replace the `*ng` directives in new code; `@for` requires `track`.
- **Pipes** transform values in templates: `{{ price | currency }}`, `date`, `async`, custom pipes. **Pure** by default (re-run only when the input reference changes); impure pipes re-run on every CD pass.

## Dependency injection and services

Services are classes provided to the injector, usually `@Injectable({ providedIn: 'root' })` (one app-wide instance, tree-shakable). Inject with the constructor or `inject(Service)`. Component-level `providers` create an instance per component. Services hold shared state and wrap `HttpClient`.

## Forms

- **Template-driven:** `ngModel`, simple forms, logic in the template.
- **Reactive forms:** `FormGroup`/`FormControl` defined in code, explicit validators (sync and async), `valueChanges` as an observable. Preferred for non-trivial forms and testability.

## Routing, guards, lazy loading

Routes map URLs to components; `loadComponent`/`loadChildren` **lazy-load** code on first navigation (smaller initial bundle). **Guards** (functional `CanActivateFn`, `CanDeactivateFn`, `CanMatchFn`) allow, block or redirect navigation (auth checks, unsaved changes). **Resolvers** pre-fetch data.

## HTTP, interceptors and security

`HttpClient` returns cold observables. An **interceptor** wraps every request/response: add the `Authorization: Bearer` header, handle 401 by refreshing the token or redirecting, add correlation ids, show global loading, or map errors.

```ts
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  const authed = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(authed).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) inject(Router).navigate(['/login']);
      return throwError(() => err);
    }));
};
// bootstrap: provideHttpClient(withInterceptors([authInterceptor]))
```

Angular **sanitises** template bindings against XSS by default; avoid `bypassSecurityTrust*` unless you truly trust the input. Configure CORS on the server for your Angular origin.

## Interview questions

````qa
Q: How do components communicate in Angular?
A: Parent to child through `@Input`, child to parent through `@Output` events, a parent can access a child via `@ViewChild`, and unrelated components share state through a service (BehaviorSubject or signals) or router parameters.

Q: Explain Angular lifecycle hooks.
A: The constructor injects dependencies; `ngOnChanges` runs when inputs change; `ngOnInit` runs once after the first inputs are set and is where loading belongs; `ngDoCheck` runs every change detection; `ngAfterViewInit` runs when the view and its children are ready; `ngOnDestroy` runs before destruction for cleanup.

Q: What is a directive? Types?
A: A class that adds behaviour to DOM elements. Components are directives with templates; structural directives (`@if`, `@for`, `*ngIf`) change the DOM structure; attribute directives change an element's look or behaviour.

Q: What are pipes and what is the difference between pure and impure?
A: Pipes transform values for display. Pure pipes run only when the input reference changes, so they are efficient; impure pipes run on every change detection and can hurt performance.

Q: Template-driven vs reactive forms?
A: Template-driven forms put logic in the template via `ngModel`, suitable for simple cases. Reactive forms define the form model in TypeScript with validators and observable value changes, giving more control, scalability and testability.

Q: What are HTTP interceptors used for?
A: Cross-cutting HTTP concerns: attaching auth tokens, handling 401/refresh, logging, correlation ids, global error handling and loading indicators.

Q: How does lazy loading work?
A: Routes use `loadComponent`/`loadChildren` so the code for a feature is downloaded only when the user first navigates there, reducing the initial bundle size.

Q: What are route guards?
A: Functions or classes that run before navigation to decide whether it may proceed: `canActivate` for authorisation, `canDeactivate` for unsaved changes, `canMatch` to select routes, and resolvers to fetch data first.

Q: Why put logic in ngOnInit instead of the constructor?
A: Inputs are not yet bound in the constructor; `ngOnInit` runs once inputs are available and keeps the constructor limited to DI, which is easier to test.
````

## Knowledge check

````quiz
Q: Where should you read an `@Input()` value for the first time?
- The constructor
+ `ngOnInit`
- `ngOnDestroy`
- A template getter
E: Inputs are bound after construction, before `ngOnInit`.

Q: Which is the best way for two unrelated components to share state?
- `@Output` events
+ A shared service with a BehaviorSubject or signal
- `@ViewChild`
- Global variables on `window`
E: A service is the standard shared state holder.

Q: What does `loadComponent` in a route enable?
+ Lazy loading of that component's code
- Eager bundling
- Server-side rendering only
- Two-way binding
E: The code is fetched when the route is first visited.
````

## Quick revision

- Parent to child `@Input`, child to parent `@Output`, siblings via a service.
- Hooks: constructor, ngOnChanges, ngOnInit, ngDoCheck, ngAfterViewInit, ngOnDestroy.
- Structural vs attribute directives; pure pipes; reactive forms; guards; lazy loading; interceptors.
- **Trap:** reading inputs or loading data in the constructor.
