---
id: sql-indexes-internals
title: How SQL indexes work internally
subject: sql
group: internals
order: 1
level: Advanced
frequency: high
tags: sql index, b-tree, b+tree, clustered index, covering index, composite index, leftmost prefix, selectivity, sargable, index scan, full table scan
summary: What a B+ tree index really is, why lookups take a handful of page reads, clustered versus secondary indexes, composite and covering indexes, why indexes slow writes, and the habits that stop the optimizer from using them.
---

## What it is and why it exists

Without an index, finding `customer_id = 42` means reading **every row** of the table (a *full table scan*): cost grows linearly with table size. An **index** is a separate, sorted structure that lets the database jump straight to the matching rows, like a book's index instead of reading every page.

## Internal working: the B+ tree

Most relational indexes are **B+ trees** (the "B" is for balanced).

```mermaid
flowchart TB
  R["Root page: 100 | 200"] --> I1["Internal: 25 | 50 | 75"]
  R --> I2["Internal: 125 | 150 | 175"]
  R --> I3["Internal: 225 | 250"]
  I1 --> L1["Leaf: 10, 20, 25 -> row pointers"]
  I1 --> L2["Leaf: 30, 40, 50 -> row pointers"]
  I2 --> L3["Leaf: 110, 125, 140 -> row pointers"]
  L1 -. "linked list" .-> L2
  L2 -. "linked list" .-> L3
```

- Data lives in fixed-size **pages** (commonly 8 KB or 16 KB), the unit the database reads from disk.
- Each internal page holds hundreds of keys, so the tree is **very shallow**: three or four levels cover millions or even billions of rows. A lookup reads one page per level, so roughly **3 to 4 page reads** instead of thousands. That is the O(log n) claim, with a huge base.
- **All entries are in the leaf pages**, sorted, and the leaves are **linked to each other**. That makes **range scans** (`BETWEEN`, `>`, `ORDER BY`) cheap: find the start, then walk along the leaves.
- Inserting into a full leaf **splits** it, which is why random keys (UUIDs) cause more page splits and fragmentation than sequential ones.

### Clustered vs secondary indexes

| | Clustered | Secondary (non-clustered) |
| --- | --- | --- |
| What the leaves hold | **The full row** (the table *is* the index) | The indexed columns plus a pointer to the row |
| How many per table | One | Many |
| MySQL InnoDB | The primary key | Leaves store the **primary key value**, so a lookup walks the secondary tree *and then* the clustered tree ("double lookup") |
| PostgreSQL | No clustered index: the table is a heap and indexes point to row locations | Same |

A **covering index** contains every column the query needs, so the database answers from the index alone and never touches the table.

## What it looks like in practice

Verified on a table of 100,000 orders (`EXPLAIN QUERY PLAN` output; other engines word it differently, such as "Seq Scan" and "Index Scan" in PostgreSQL):

```sql
SELECT * FROM orders WHERE customer_id = 42;
```

```output
before:  SCAN orders
after CREATE INDEX idx_orders_customer ON orders(customer_id):
         SEARCH orders USING INDEX idx_orders_customer (customer_id=?)
```

### Composite indexes and the leftmost-prefix rule

An index on `(customer_id, status, created)` is sorted by customer, then status within a customer, then created. It can serve queries that start from the **left**:

```output
WHERE customer_id = ? AND status = ?        -> SEARCH ... USING INDEX (customer_id=? AND status=?)
WHERE status = ? AND created > ?            -> SCAN orders   (leading column missing)
SELECT customer_id, status WHERE customer_id=? -> SEARCH ... USING COVERING INDEX
```

Order columns by: equality filters first, then range filters, with the most selective useful column early. An index on `(a, b)` makes a separate index on `(a)` redundant.

## When the optimizer will not use your index

- **A function on the column:** `WHERE YEAR(created) = 2024` or `substr(created,1,7) = '2024-03'`. The index is sorted by `created`, not by the function result. Verified: this gave `SCAN orders`, while the equivalent range gave `SEARCH ... USING INDEX idx_created (created>? AND created<?)` and both matched the same 8,350 rows.
- **Implicit type conversion:** comparing a string column to a number (or the reverse) can force a conversion on every row.
- **Leading wildcard:** `LIKE '%smith'` cannot use a normal index; `LIKE 'smith%'` can.
- **Low selectivity:** a column with few distinct values (status with 3 values) matches a large share of rows, and reading the index plus the table can cost more than one scan, so the optimizer rightly ignores it. High **cardinality** (many distinct values) makes an index valuable.
- **`OR` across columns** and `!=` conditions often defeat an index.
- **Stale statistics:** the optimizer chooses plans from table statistics; run `ANALYZE` (or the engine's equivalent) after big data changes.
- Fix function problems by **rewriting as a range** or creating a **functional/expression index** where supported (PostgreSQL, Oracle, MySQL 8+).

## The cost of indexes

Every index is extra storage and **every `INSERT`, `UPDATE` of an indexed column and `DELETE` must update every index** on the table, including page splits. Too many indexes slow writes and bloat memory. Index what your real queries filter, join and sort on, not every column. Foreign key columns used in joins usually need an index.

## Interview questions

````qa
Q: How does a database index work internally?
A: Most use a B+ tree: a balanced, shallow tree of fixed-size pages where internal pages route by key and the sorted leaf pages hold the indexed values with pointers to rows. A lookup reads one page per level, typically 3 to 4 reads even for millions of rows. Leaves are linked, so range scans walk along them. Inserts may split pages.

Q: Clustered vs non-clustered index?
A: A clustered index stores the full rows in the index order, so there is one per table (in InnoDB, the primary key). A non-clustered index is a separate structure whose leaves point to the rows (in InnoDB, they store the primary key and need a second lookup in the clustered tree). A covering index avoids the second lookup.

Q: What is a composite index and the leftmost-prefix rule?
A: An index on several columns sorted by the first, then the second within it, and so on. It can serve queries that filter on a prefix of its columns (a; a and b), but not on later columns alone (b). Put equality-filtered columns before range-filtered ones.

Q: Why might the database ignore your index?
A: Functions applied to the column, implicit type conversion, a leading wildcard in LIKE, low selectivity (the planner decides a scan is cheaper), OR conditions, or stale statistics. Check with EXPLAIN and rewrite the predicate to be sargable.

Q: What are the downsides of indexes?
A: Extra storage and slower writes, because inserts, deletes and updates of indexed columns must maintain every index, including page splits. Redundant or unused indexes waste resources.

Q: What is a covering index?
A: An index that includes all columns a query needs, so the engine answers from the index alone and skips the table lookup.

Q: What is index selectivity or cardinality?
A: The number of distinct values relative to rows. High-cardinality columns (email, id) are good index candidates; low-cardinality ones (boolean, status) rarely help on their own.

Q: How would you make `WHERE YEAR(created) = 2024` fast?
A: Rewrite as `created >= '2024-01-01' AND created < '2025-01-01'` so the index on `created` is usable, or create a functional index on the expression if the engine supports it.

Q: Why are UUID primary keys sometimes a problem for InnoDB?
A: Random keys insert at random positions in the clustered index, causing page splits and fragmentation and poorer cache locality than sequential keys. Time-ordered identifiers (UUIDv7, ULID) or auto-increment keys avoid this.
````

## Knowledge check

````quiz
Q: A table has an index on `(a, b, c)`. Which filter can use it efficiently?
- `WHERE b = 1`
- `WHERE c = 1`
+ `WHERE a = 1 AND b = 2`
- `WHERE b = 2 AND c = 3`
E: The index is sorted by `a` first, so a query must start from the left-most column.

Q: Which predicate stops a normal index on `created` being used?
- `created >= '2024-03-01'`
+ `YEAR(created) = 2024`
- `created BETWEEN a AND b`
- `created = '2024-03-01'`
E: The function must be evaluated for every row, so the sorted order of `created` cannot be used.

Q: Why are B+ tree lookups fast even for huge tables?
+ The tree is very shallow (high fan-out), so only a few pages are read
- Everything is cached in RAM
- Keys are hashed
- Rows are stored in the leaf of every level
E: Each page holds hundreds of keys, so three or four levels cover millions of rows.
````

## Quick revision

- B+ tree: shallow, sorted, linked leaves, about 3 to 4 page reads for millions of rows; good for equality and range.
- Clustered = table in index order (InnoDB PK); secondary leaves point to rows; covering index avoids the table.
- Composite: leftmost prefix; equality columns before range columns.
- Not used when: functions on columns, type conversion, leading `%`, low selectivity, stale stats.
- Indexes cost writes and space. **Trap:** "add an index on every column".
