---
id: sql-query-optimization
title: SQL query optimization: a repeatable workflow
subject: sql
group: internals
order: 2
level: Advanced
frequency: high
tags: query optimization, explain, slow query, sargable, pagination, keyset pagination, join, statistics, execution plan, covering index
summary: How to approach a slow query like an engineer: measure, read the execution plan, fix the real bottleneck (predicates, indexes, joins, pagination, round trips) and prove the improvement.
---

## What it is and why it exists

"Make this query faster" is a common scenario question, and the weak answer is "add an index". The strong answer is a **process**: measure first, find the bottleneck from the plan, change one thing, measure again. Most slow pages are caused by a handful of repeating problems.

## The workflow

```mermaid
flowchart LR
  A["Find it<br/>slow query log, APM, p99"] --> B["Reproduce with real data volume"]
  B --> C["Read the plan<br/>EXPLAIN / EXPLAIN ANALYZE"]
  C --> D{"Biggest cost?"}
  D -- "full scan on a big table" --> E["Index or sargable rewrite"]
  D -- "huge row counts into a join" --> F["Filter earlier, fix join keys"]
  D -- "sort or temp table" --> G["Index that matches ORDER BY"]
  D -- "too many queries" --> H["Batch, join fetch, cache"]
  E --> I["Measure again, compare"]
  F --> I
  G --> I
  H --> I
```

1. **Find** the real culprit: the database slow-query log, `pg_stat_statements`, APM traces (one slow endpoint with a hundred child DB spans is N+1, not a slow query).
2. **Reproduce** with production-like volume. A query that is instant on 1,000 rows may scan 50 million in production.
3. **Read the plan.** `EXPLAIN` shows the *estimated* plan; `EXPLAIN ANALYZE` (PostgreSQL, MySQL 8.0.18+) runs the query and shows the *actual* time and row counts. Look for: full scans on large tables, estimated rows far from actual rows (stale statistics), sorts or temporary tables, nested loops over big inputs.
4. **Change one thing**, re-measure, keep what is proven.

## The usual fixes

**1. Make predicates sargable** (able to use an index): no function on the column, no implicit type conversion, no leading wildcard. Verified on 100,000 rows: both queries return 8,350 rows, but `substr(created,1,7) = '2024-03'` gave `SCAN orders` while `created >= '2024-03-01' AND created < '2024-04-01'` gave `SEARCH orders USING INDEX idx_created`.

**2. Select only what you need.** `SELECT *` drags every column over the network, blocks covering indexes and hurts when columns are large (JSON, text). Name the columns.

**3. Fix deep pagination.** `LIMIT 20 OFFSET 100000` makes the database read and throw away 100,000 rows every time. Use **keyset (seek) pagination**:

```sql
-- offset: gets slower the deeper the page
SELECT id, created, amount FROM orders ORDER BY id LIMIT 20 OFFSET 100000;

-- keyset: constant cost, uses the index on id
SELECT id, created, amount FROM orders WHERE id > :last_seen_id ORDER BY id LIMIT 20;
```

Trade-off: keyset cannot jump to "page 5,000", but it is ideal for infinite scroll and APIs.

**4. Index for the whole query**, not one column: filter columns, then the `ORDER BY` column, possibly as a covering index so there is no sort and no table lookup (see the indexes topic).

**5. Joins:** index the foreign key columns on the joined side, join on columns of identical type, filter rows *before* joining where the planner does not, and prefer `EXISTS` to `IN (big subquery)` for existence checks on large sets (modern planners often treat them alike, so check the plan).

**6. Reduce round trips.** N+1 from an ORM is a bigger real-world problem than any single slow SQL statement: batch (`IN`), join fetch, or fetch the data once and join in memory (see the N+1 topic).

**7. Keep statistics fresh** (`ANALYZE`). A bad row estimate leads the planner to pick a nested loop where a hash join would be right.

**8. Beyond the query:** cache read-heavy results, move reporting off the primary to a read replica, partition very large tables by date, archive old rows, precompute aggregates in a summary table, and keep transactions short so locks do not pile up.

> [!TIP]
> In an interview, narrate the process: "I would first look at the plan. If it is a full scan on a large table with a function on the column, I would rewrite the predicate as a range and index it, then compare timings with EXPLAIN ANALYZE." That shows judgement, not memorised tricks.

## A scenario answer: "this API endpoint is slow, what do you do?"

1. Check APM: is time spent in the app, the DB, or an external call?
2. If DB: count the queries per request (N+1?), then find the slowest statement.
3. Run `EXPLAIN ANALYZE` on production-like data; check scans, estimates vs actual rows, sorts.
4. Fix (sargable predicate, composite or covering index, keyset pagination, projection instead of entity, batching).
5. Verify the plan and latency again, add a regression check (query-count test, alert on p99).
6. Mention trade-offs: extra index cost on writes, caching staleness.

## Interview questions

````qa
Q: How do you optimize a slow SQL query?
A: Measure first (slow query log or APM), reproduce with realistic data, and read the execution plan with EXPLAIN or EXPLAIN ANALYZE to find the dominant cost: full scans, bad row estimates, sorts or heavy joins. Then fix that cause (sargable predicates, a composite or covering index, selecting fewer columns, keyset pagination, better joins, batching) and measure again to prove the gain.

Q: What is the difference between EXPLAIN and EXPLAIN ANALYZE?
A: EXPLAIN shows the planner's estimated plan and costs without running the query. EXPLAIN ANALYZE executes the query and reports actual timings and row counts, so you can spot where estimates were wrong. Run it carefully on writes, since it really executes them.

Q: Why is OFFSET pagination slow for deep pages and what is the alternative?
A: The database must produce and skip all the offset rows each time, so cost grows with the page number. Keyset pagination remembers the last seen key and uses `WHERE key > :last ORDER BY key LIMIT n`, which uses the index and has constant cost.

Q: What is a sargable predicate?
A: One the optimizer can satisfy with an index seek: a column compared directly to a value or range, with no function on the column, no implicit conversion and no leading wildcard. For example `created >= ? AND created < ?` instead of `YEAR(created) = ?`.

Q: Why is SELECT * discouraged?
A: It transfers unneeded columns, prevents covering-index plans, increases memory and network use, and breaks when the schema changes. Select only the required columns.

Q: Your query uses an index but is still slow. Why?
A: The index may have low selectivity so it returns many rows, require a table lookup per row, still need a big sort, join a huge intermediate result, rely on stale statistics, or the time may be spent outside the database (round trips, N+1, serialisation). The plan and APM show which.

Q: How do indexes help ORDER BY?
A: If the index order matches the ORDER BY (after the equality filters), rows are read already sorted so the database avoids a sort step, which is crucial with LIMIT.

Q: What would you do for a reporting query that scans millions of rows?
A: Move it to a read replica or warehouse, precompute aggregates into a summary table, add partitioning by date so only relevant partitions are scanned, and schedule heavy reports off-peak.

Q: How do you prevent a slow query from reaching production again?
A: Use production-like data in performance tests, review plans for new queries, set statement timeouts and slow-query alerts, assert query counts in tests, and monitor p99 latency.
````

## Knowledge check

````quiz
Q: Which rewrite is most likely to let an index on `created` be used?
- `WHERE MONTH(created) = 3`
+ `WHERE created >= '2024-03-01' AND created < '2024-04-01'`
- `WHERE CAST(created AS CHAR) LIKE '2024-03%'`
- `WHERE created + 0 = 20240301`
E: The column is compared directly to a range.

Q: Why does `OFFSET 100000` get slow?
+ The database reads and discards 100,000 rows before returning the page
- The index is dropped
- OFFSET disables caching
- It locks the table
E: Keyset pagination avoids the skipping.

Q: What does a large gap between estimated and actual rows in EXPLAIN ANALYZE usually suggest?
- A faster plan is being used
+ Stale or inaccurate statistics are misleading the planner
- The query is already optimal
- The index is covering
E: Refresh statistics and check data skew.
````

## Quick revision

- Process: find, reproduce, read the plan, change one thing, measure.
- Sargable predicates; select needed columns; keyset pagination; index for filter plus order; fix N+1; keep stats fresh.
- `EXPLAIN` = estimate, `EXPLAIN ANALYZE` = actual.
- **Trap:** "just add an index" without reading the plan.
