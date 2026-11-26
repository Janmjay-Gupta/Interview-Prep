---
id: jpa-n-plus-one
title: JPA/Hibernate: lazy loading and the N+1 query problem
subject: spring
group: data
order: 2
level: Advanced
frequency: high
tags: n+1, jpa, hibernate, lazy loading, join fetch, entitygraph, batchsize, projection, pagination, persistence context, open session in view
summary: Why one innocent loop produces hundreds of SQL queries, how to detect it, every fix (JOIN FETCH, EntityGraph, batch fetching, projections) and the traps that come with each.
---

## What it is and why it exists

**N+1** is when loading N parent rows triggers **1 query for the parents plus N additional queries** (one per parent) to load a lazy association. It is invisible in the code and in small test data, then devastating in production: 1,000 orders become 1,001 round trips.

## Fundamentals: why it happens

- Hibernate keeps a **persistence context** (first-level cache) for the transaction. Entities are *managed* in it.
- Collections (`@OneToMany`, `@ManyToMany`) are **LAZY** by default: Hibernate puts a proxy/placeholder and loads the rows **only when you touch them**.
- `@ManyToOne` and `@OneToOne` default to **EAGER**, which is a common trap: it triggers extra selects per entity even if you never use the association. Prefer `fetch = LAZY` everywhere and fetch what you need per query.

```java
@Entity class Order {
    @Id Long id;
    @OneToMany(mappedBy = "order") List<OrderLine> lines;      // LAZY by default
}

List<Order> orders = orderRepository.findAll();                // 1 query: select * from orders
for (Order o : orders) {
    total += o.getLines().size();                              // N queries: select * from order_line where order_id = ?
}
```

```mermaid
sequenceDiagram
  participant App
  participant DB
  App->>DB: select * from orders (1 query)
  DB-->>App: 100 rows
  loop for each of the 100 orders
    App->>DB: select * from order_line where order_id = ?
    DB-->>App: lines
  end
  Note over App,DB: 101 queries and 101 network round trips
```

Latency grows **linearly with data**: 101 queries at 2 ms each is 200 ms, 10,001 queries is 20 seconds, and the DB connection is held the whole time (see the transaction topic).

## Detecting it

- Log SQL in development: `spring.jpa.show-sql=true` or `logging.level.org.hibernate.SQL=DEBUG` (and bind parameters at TRACE). Many near-identical selects differing only by id is the signature.
- Hibernate statistics (`hibernate.generate_statistics=true`) or **p6spy / datasource-proxy** to count queries per request.
- In tests, assert the query count (for example with datasource-proxy or Hibernate's `StatisticsImplementor`) so a regression fails the build.
- APM traces: a request span with hundreds of DB child spans.

## Fixes

| Fix | How | Trade-off |
| --- | --- | --- |
| **`JOIN FETCH`** | `select o from Order o join fetch o.lines` | One query, parents and children together. **Duplicates parent rows** in the result set (use `distinct`), cannot be paginated safely |
| **`@EntityGraph`** | `@EntityGraph(attributePaths = "lines")` on the repository method | Same as join fetch, declared per method, reusable |
| **Batch fetching** | `@BatchSize(size = 50)` or `hibernate.default_batch_fetch_size=50` | Loads children for many parents with `where order_id in (?, ?, ...)`: N+1 becomes **1 + N/50**. Safe with pagination, simplest global mitigation |
| **DTO projection** | `select new OrderSummary(o.id, count(l)) ... group by` or interface projections | Fetch exactly the columns needed, no entity overhead. Best for read-only views |
| **Subselect fetch** | `@Fetch(FetchMode.SUBSELECT)` | Loads all children for the original query's parents in one extra query |

### Traps with the fixes

- **Join fetch + pagination:** `join fetch` of a collection with `Pageable` makes Hibernate fetch **all rows and paginate in memory** (warning HHH000104). Paginate the parent ids first, or use batch fetching.
- **Fetching two collections at once** (`List` bags) throws `MultipleBagFetchException` and a join of two collections multiplies rows (a Cartesian product). Use `Set`, fetch one collection per query, or batch.
- **Switching to `EAGER` globally** does not fix N+1; it moves it and affects every query. Use per-query fetch plans.
- **Open Session in View** (`spring.jpa.open-in-view`, enabled by default in Boot) keeps the Hibernate session open during view rendering, hiding lazy loading problems and holding a connection longer. Many teams disable it and load what the use case needs inside the service.
- **`LazyInitializationException`** appears when you touch a lazy association after the session closed. The fix is to fetch it in the service (join fetch/graph/DTO), not to make everything eager.

## Code you can run

The effect can be shown without a database: count "queries" in a simulated lazy load.

```java title="NPlusOneSimulation.java" run
import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;

public class NPlusOneSimulation {
    static int queries = 0;

    record Line(int orderId, int qty) {}
    static class Order {
        final int id;
        List<Line> lines;                                   // null until "lazily loaded"
        Order(int id) { this.id = id; }
        List<Line> lines() {
            if (lines == null) { queries++; lines = List.of(new Line(id, 1), new Line(id, 2)); }   // one query per order
            return lines;
        }
    }

    static List<Order> findAll() { queries++; return IntStream.rangeClosed(1, 100).mapToObj(Order::new).toList(); }

    public static void main(String[] args) {
        int total = 0;
        for (Order o : findAll()) total += o.lines().size();
        System.out.println("lazy loop: " + queries + " queries, total lines " + total);

        queries = 0;
        List<Order> withLines = new ArrayList<>(findAll());                 // 1 query for orders
        queries++;                                                          // 1 query: ... where order_id in (all ids)
        withLines.forEach(o -> o.lines = List.of(new Line(o.id, 1), new Line(o.id, 2)));
        for (Order o : withLines) total += o.lines().size();
        System.out.println("fetch join / batch: " + queries + " queries");
    }
}
```

```output
lazy loop: 101 queries, total lines 200
fetch join / batch: 2 queries
```

## Real-world usage

- **List screens** ("orders with item count"): use a DTO projection with an aggregate, not entities.
- **Detail screens:** `@EntityGraph` or join fetch for the one aggregate you load.
- **Default safety net:** set `hibernate.default_batch_fetch_size` (for example 50) so accidental lazy loops cost `1 + N/50` queries instead of `1 + N`.
- **Spring Data JPA:** `findAll()` returns entities; derived queries accept `@EntityGraph`; use `Pageable` on parents only.

## Interview questions

````qa
Q: Explain the N+1 query problem.
A: Loading N parent entities with one query, then touching a lazy association on each causes one extra query per parent, so 1 + N queries in total. It is caused by lazy loading inside a loop, is invisible in small data sets and scales linearly with row count, wasting round trips and holding the connection.

Q: What are the solutions for solving the N+1 problem?
A: Fetch the association in the same query with JOIN FETCH or `@EntityGraph`; use batch fetching (`@BatchSize` or `default_batch_fetch_size`) so children load with IN queries; use DTO projections to select only the needed columns and aggregates; or use subselect fetching. Choose per use case, and detect with SQL logs, statistics or query-count assertions in tests.

Q: What are the downsides of JOIN FETCH?
A: It duplicates parent rows when joining a collection (needs `distinct`), breaks DB-level pagination (Hibernate paginates in memory with a warning), fails with `MultipleBagFetchException` when fetching two bag collections, and loads the full entity graph even if only a few columns are needed.

Q: How do you paginate parents that have a collection you also want to fetch?
A: Query the page of parent ids first with `Pageable`, then fetch those parents with their collection via `where id in (:ids)` and join fetch, or rely on batch fetching so the pagination stays in SQL.

Q: Default fetch types in JPA?
A: `@OneToMany` and `@ManyToMany` are LAZY; `@ManyToOne` and `@OneToOne` are EAGER. Best practice is to make associations LAZY and decide fetching per query.

Q: What is LazyInitializationException and how do you fix it?
A: It occurs when a lazy association is accessed after the persistence context closed. Fix it by loading the needed data inside the transactional service (join fetch, entity graph or DTO) rather than making the mapping eager or relying on Open Session in View.

Q: What is the first-level cache?
A: The per-transaction persistence context: within a session, loading the same entity id twice returns the same instance without a second query, and changes to managed entities are flushed at commit (dirty checking).

Q: How do you find N+1 problems in a running application?
A: Enable SQL logging or use p6spy/datasource-proxy, turn on Hibernate statistics, look for many repeated selects per request in APM traces, and add automated tests that assert the number of queries for key endpoints.

Q: Why is `spring.jpa.open-in-view` often disabled?
A: It keeps the session and a database connection open until the response is rendered, allowing lazy loading in controllers or serialisation, which hides N+1 problems and holds connections longer than necessary.
````

## Knowledge check

````quiz
Q: A list endpoint loads 50 orders and serialises each order's `lines` (lazy). How many queries does the default code run?
- 1
- 2
+ 51
- 50
E: One query for the orders and one per order for its lines.

Q: Which fix keeps database-level pagination working while avoiding N+1 on a collection?
- `JOIN FETCH` with `Pageable`
+ Batch fetching (`@BatchSize` / `default_batch_fetch_size`)
- Setting the collection to EAGER
- Calling `size()` in a loop
E: Batch fetching loads children with IN queries after the page of parents is fetched.

Q: What is the default fetch type of `@ManyToOne`?
- LAZY
+ EAGER
- NONE
- SUBSELECT
E: To-one associations are eager by default and are usually switched to LAZY.
````

## Quick revision

- N+1 = 1 parent query + N child queries from lazy loads in a loop.
- Fix: `JOIN FETCH` / `@EntityGraph`, batch fetching, DTO projections, subselect.
- Traps: join fetch + pagination in memory; two bags; EAGER is not a fix; OSIV hides it.
- Detect: SQL logs, statistics, p6spy, query-count tests, APM.
- **Trap:** `@ManyToOne` is EAGER by default.
