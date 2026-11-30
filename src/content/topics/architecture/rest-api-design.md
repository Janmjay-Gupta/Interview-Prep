---
id: rest-api-design
title: REST principles, API design and versioning
subject: architecture
group: fundamentals
order: 2
level: Core
frequency: high
tags: rest, api design, http methods, status codes, idempotency, versioning, put vs patch, pagination, hateoas, statelessness, richardson maturity
summary: What REST actually requires (the constraints), how to design resources, methods and status codes, idempotent and safe methods, pagination and error contracts, and the main API versioning strategies with their trade-offs.
---

## What it is and why it exists

**REST** (Representational State Transfer) is an architectural style for networked APIs: model your system as **resources** identified by URLs, manipulate them through a small uniform set of operations (the HTTP methods), and keep the server **stateless**. It matters because it gives scalable, cacheable, loosely coupled APIs that any client can consume.

## The REST constraints

1. **Client-server:** separate UI from data storage so each evolves independently.
2. **Stateless:** each request carries everything the server needs (auth token, parameters). No server-side session between requests, so any instance can serve any request and you scale horizontally.
3. **Cacheable:** responses say whether they may be cached (`Cache-Control`, `ETag`).
4. **Uniform interface:** resources identified by URIs, manipulated via representations (JSON), self-descriptive messages, and (in full REST) hypermedia links (HATEOAS).
5. **Layered system:** clients cannot tell whether they talk to the origin, a gateway or a cache.
6. **Code on demand** (optional).

Most real "REST APIs" are really *JSON over HTTP* at level 2 of the **Richardson maturity model** (resources + correct HTTP verbs and status codes); level 3 adds hypermedia links.

## Resources, methods and status codes

Use **nouns, plural, hierarchical**: `GET /orders/42/items`, not `/getOrderItems`.

| Method | Meaning | Safe | Idempotent | Typical success |
| --- | --- | --- | --- | --- |
| GET | Read | yes | yes | 200 |
| POST | Create / non-idempotent action | no | **no** | 201 + `Location` header |
| PUT | Replace the whole resource | no | yes | 200 / 204 |
| PATCH | Partial update | no | not guaranteed | 200 / 204 |
| DELETE | Remove | no | yes | 204 |

**Safe** = does not change state. **Idempotent** = repeating gives the same server state as once (the second `DELETE` may return 404 but the state is the same). **PUT vs PATCH:** PUT sends the full representation and replaces it; PATCH sends only the changes.

**Status codes by family:** 2xx success (200 OK, 201 Created, 204 No Content); 3xx redirect/caching (304 Not Modified); 4xx client error (400 bad request/validation, 401 unauthenticated, 403 forbidden, 404 not found, 405 method not allowed, 409 conflict, 415 unsupported media type, 422 unprocessable entity, 429 too many requests); 5xx server error (500, 502, 503, 504). Return the right code; never return 200 with an error body.

## Designing the API well

- **Consistent error contract** (for example RFC 7807/9457 problem details): `type`, `title`, `status`, `detail`, plus a stable machine-readable `code`. No stack traces.
- **Pagination, filtering, sorting:** `GET /orders?status=PAID&page=2&size=20&sort=created,desc`. Prefer cursor/keyset pagination for large or changing data.
- **Idempotency for POST:** accept an `Idempotency-Key` header so retries do not duplicate (see the distributed consistency topic).
- **Validation** on input (Bean Validation) and **authorisation** per resource.
- **Concurrency control:** `ETag` + `If-Match` for optimistic updates (412 on mismatch).
- **Don't expose entities**: return DTOs so internal schema changes do not break clients.
- **Naming and consistency** beat cleverness; document with OpenAPI.

## API versioning

You version an API so existing clients keep working while the contract evolves. The first rule: **prefer backward-compatible changes** (add optional fields, add endpoints) and version only for breaking changes (removing or renaming fields, changing meaning or types).

| Strategy | Example | Pros | Cons |
| --- | --- | --- | --- |
| **URI path** | `/v1/orders` | Obvious, easy to route, cache and test | URL changes per version; "purists" say the resource did not change |
| **Query parameter** | `/orders?version=2` | Simple | Easy to forget; caching and routing care |
| **Header** | `X-API-Version: 2` | Clean URLs | Hidden, harder to test in a browser |
| **Media type (content negotiation)** | `Accept: application/vnd.shop.v2+json` | Most RESTful, fine-grained | Complex for clients and tooling |

Practical guidance: URI versioning is the most common and the easiest to explain. Run versions side by side, **deprecate** with a clear timeline (`Deprecation`/`Sunset` headers, release notes), monitor which clients still use the old one, and keep the number of live versions small. In Spring, this is routing by path prefix or by `@RequestMapping(headers=...)`/`produces=`, or an `ApiVersion` resolver in recent Spring versions.

## Real-world scenario

*"The mobile app (old versions stay in the wild for months) needs a renamed field."* Keep `v1` unchanged, add `v2` with the new shape sharing the same service layer, map entities to different DTOs per version, announce a sunset date, and watch traffic per version before removing `v1`.

## Interview questions

````qa
Q: What are the REST principles?
A: Client-server separation, statelessness, cacheability, a uniform interface (resource identification via URIs, representations, self-descriptive messages, hypermedia), a layered system and optional code on demand. In practice, designing resources with proper HTTP methods and status codes, keeping servers stateless so they scale horizontally, and making responses cacheable where appropriate.

Q: What does stateless mean and why does it matter?
A: The server stores no client session between requests; every request carries the needed context such as an auth token. It lets any instance handle any request, which makes load balancing, scaling and failover simple, but clients or tokens must carry the state.

Q: PUT vs POST vs PATCH?
A: POST creates a resource or triggers a non-idempotent action. PUT replaces a resource entirely and is idempotent. PATCH applies a partial update and is not guaranteed idempotent.

Q: What are safe and idempotent methods?
A: Safe methods (GET, HEAD, OPTIONS) do not modify state. Idempotent methods (GET, PUT, DELETE, HEAD, OPTIONS) produce the same server state when repeated. POST is neither, so retries need an idempotency key.

Q: Which status codes would you return for common cases?
A: 200 for successful reads, 201 with Location for creation, 204 for success with no body, 400 for malformed or invalid input, 401 unauthenticated, 403 forbidden, 404 missing, 409 conflict, 422 for business-rule failures, 429 for rate limiting and 5xx for server faults.

Q: How do you version REST APIs and what are the trade-offs?
A: Common strategies are URI path versioning (simple, visible), headers, query parameters and media-type versioning (cleanest but harder for clients). I prefer additive, backward-compatible changes and version only for breaking changes, run versions in parallel with a deprecation timeline, and track usage before retiring old ones.

Q: How do you design pagination?
A: Offset pagination with page and size is simple but slow for deep pages and unstable when data changes; cursor/keyset pagination is stable and efficient for large datasets. Return metadata (total or next cursor) and enforce a maximum page size.

Q: What is HATEOAS?
A: Hypermedia as the engine of application state: responses include links to related actions and resources so clients navigate the API dynamically. It is the highest Richardson maturity level and is used less often in practice.

Q: How do you handle concurrent updates to a resource in a REST API?
A: Return an ETag with the resource and require `If-Match` on updates; if it does not match, respond 412 Precondition Failed (or 409). This is optimistic locking at the HTTP level.

Q: REST vs GraphQL vs gRPC?
A: REST is simple, cacheable and ubiquitous but can over- or under-fetch. GraphQL lets clients choose fields and fetch related data in one request at the cost of caching and complexity. gRPC uses binary Protobuf over HTTP/2 for fast, strongly typed service-to-service calls but is less browser friendly.
````

## Knowledge check

````quiz
Q: Which method is NOT idempotent by definition?
- PUT
- DELETE
+ POST
- GET
E: Repeating a POST may create duplicates, so retries need an idempotency key.

Q: A request body is valid JSON but breaks a business rule (insufficient balance). Which status is most fitting?
- 200
- 404
+ 422 (or 409 for a state conflict)
- 500
E: It is a client-side semantic error, not a server fault.

Q: What is the main benefit of statelessness?
+ Any server instance can handle any request, which enables horizontal scaling
- Faster database queries
- Smaller responses
- No authentication needed
E: No server session affinity is required.
````

## Quick revision

- REST constraints: client-server, stateless, cacheable, uniform interface, layered. Most APIs are Richardson level 2.
- Nouns and plurals; correct verbs and codes; safe vs idempotent; PUT replaces, PATCH patches.
- Versioning: URI (common), header, query, media type. Prefer backward-compatible changes; deprecate with a timeline.
- Errors as problem details; pagination (keyset for big data); `Idempotency-Key`; `ETag`/`If-Match`.
- **Trap:** returning 200 with an error body.
