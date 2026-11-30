---
id: sql-window-functions
title: SQL window functions and the Nth highest salary
subject: sql
group: querying
order: 1
level: Core
frequency: high
tags: sql, window functions, row_number, rank, dense_rank, nth highest salary, partition by, lag, lead, running total, 4th highest salary
summary: How window functions compute across related rows without collapsing them, the difference between ROW_NUMBER, RANK and DENSE_RANK, and five ways to find the Nth highest salary with the trap in each.
---

## What it is and why it exists

`GROUP BY` collapses many rows into one row per group. Sometimes you need the aggregate or the rank **next to every original row**: "each employee with their department's average", "the 4th highest salary", "this month's sales minus last month's". A **window function** does that: it looks at a *window* of rows related to the current row and returns a value for each row, **without removing any rows**.

```sql
function() OVER (
    PARTITION BY dept        -- optional: restart the window for each dept
    ORDER BY salary DESC     -- optional: order inside the window
    -- optional frame: ROWS BETWEEN ... AND ...
)
```

The sample table used on this page (verified on a real SQL engine; the syntax is standard and works in PostgreSQL, MySQL 8+, Oracle and SQL Server):

| id | name | dept | salary |
| --- | --- | --- | --- |
| 1 | Asha | IT | 90000 |
| 2 | Ravi | HR | 70000 |
| 3 | Meera | IT | 120000 |
| 4 | Karan | Finance | 85000 |
| 5 | Sana | HR | 95000 |
| 6 | John | IT | 90000 |
| 7 | Priya | Finance | 110000 |
| 8 | Dev | HR | 70000 |

## ROW_NUMBER vs RANK vs DENSE_RANK

All three number rows in the window's order. They differ only in how they treat **ties**.

```sql
SELECT name, salary,
       ROW_NUMBER() OVER (ORDER BY salary DESC) AS rn,
       RANK()       OVER (ORDER BY salary DESC) AS rnk,
       DENSE_RANK() OVER (ORDER BY salary DESC) AS drnk
FROM employees ORDER BY salary DESC, name;
```

```output
name  | salary | rn | rnk | drnk
Meera | 120000 | 1  | 1   | 1
Priya | 110000 | 2  | 2   | 2
Sana  | 95000  | 3  | 3   | 3
Asha  | 90000  | 4  | 4   | 4
John  | 90000  | 5  | 4   | 4
Karan | 85000  | 6  | 6   | 5
Dev   | 70000  | 8  | 7   | 6
Ravi  | 70000  | 7  | 7   | 6
```

- **`ROW_NUMBER`**: always unique (1, 2, 3, ...). For tied rows the order is **arbitrary** unless you add a tie-breaker: note Dev got 8 and Ravi 7 above.
- **`RANK`**: ties share a rank and then **skip** (4, 4, then 6).
- **`DENSE_RANK`**: ties share a rank and there is **no gap** (4, 4, then 5). This is the one for "Nth highest *value*".

## Nth highest salary: five ways

"4th highest salary" means the 4th highest **distinct** value. In the data above that is **90000**, held by two people.

**1. DENSE_RANK (the answer to give first)**

```sql
SELECT DISTINCT salary
FROM (SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS dr FROM employees) t
WHERE dr = 4;
```

```output
salary
90000
```

Want the *employees* with that salary? Select `name, salary` instead (Asha and John come back).

**2. LIMIT/OFFSET on distinct values**

```sql
SELECT DISTINCT salary FROM employees ORDER BY salary DESC LIMIT 1 OFFSET 3;   -- N-1 = 3
```

Standard SQL / Oracle 12c+ / SQL Server: `ORDER BY salary DESC OFFSET 3 ROWS FETCH NEXT 1 ROWS ONLY`.

**3. Correlated subquery (works everywhere, slower)**

```sql
SELECT DISTINCT salary FROM employees e1
WHERE (SELECT COUNT(DISTINCT salary) FROM employees e2 WHERE e2.salary > e1.salary) = 3;
```

"Exactly 3 distinct salaries are higher than mine" means I am the 4th highest.

**4. The 2nd highest only: `MAX` below the `MAX`**

```sql
SELECT MAX(salary) FROM employees WHERE salary < (SELECT MAX(salary) FROM employees);   -- 110000
```

**5. Java Streams (the same question in Java)**: `distinct().sorted(reverseOrder()).skip(3).findFirst()`, see the Stream drills.

### The traps

| Trap | What happens |
| --- | --- |
| Using `ROW_NUMBER` | Counts duplicates as separate positions: row 4 might be a *duplicate* of the 3rd highest value |
| Forgetting `DISTINCT` / using `RANK` | Same issue: ties distort the count |
| Fewer than N distinct salaries | The query returns **no row**. If the question wants `NULL`, wrap it: `SELECT (SELECT DISTINCT ... LIMIT 1 OFFSET 3) AS nth` |
| Filtering a window function in `WHERE` | **Not allowed**: window functions run after `WHERE`. Wrap in a subquery or CTE, as above |
| Large tables | A window sort is O(n log n); an index on `salary` helps the `LIMIT/OFFSET` form |

## More patterns worth knowing

**Top earner per department** (use a tie-breaker so the result is deterministic):

```sql
SELECT dept, name, salary FROM (
  SELECT dept, name, salary,
         ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC, name) AS rn
  FROM employees) t
WHERE rn = 1 ORDER BY dept;
```

```output
dept    | name  | salary
Finance | Priya | 110000
HR      | Sana  | 95000
IT      | Meera | 120000
```

**LAG and a running total** (`LAG` reads the previous row, `SUM() OVER (ORDER BY ...)` accumulates):

```sql
SELECT name, salary,
       LAG(salary) OVER (ORDER BY id)  AS prev_salary,
       SUM(salary) OVER (ORDER BY id)  AS running_total
FROM employees ORDER BY id;
```

```output
name  | salary | prev_salary | running_total
Asha  | 90000  | NULL        | 90000
Ravi  | 70000  | 90000       | 160000
Meera | 120000 | 70000       | 280000
...   | ...    | ...         | ...
Dev   | 70000  | 110000      | 730000
```

**An aggregate beside every row** (impossible with plain `GROUP BY`): `AVG(salary) OVER (PARTITION BY dept)` returned 97500 for both Finance rows, 78333 for the three HR rows and 100000 for the three IT rows.

> [!TRAP]
> When a window has `ORDER BY` and no explicit frame, the default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, which includes **all peer rows with the same ordering value**. A running `SUM` over a column with ties jumps by the whole tied group at once. Use `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` for strict row-by-row accumulation.

## Interview questions

````qa
Q: How do you find the 4th highest salary in SQL?
A: Rank the distinct salaries and pick rank 4: wrap `DENSE_RANK() OVER (ORDER BY salary DESC)` in a subquery and filter `dr = 4`. I use `DENSE_RANK` because ties must not create gaps or inflate positions. Alternatives are `SELECT DISTINCT salary ... ORDER BY salary DESC LIMIT 1 OFFSET 3` and a correlated subquery counting distinct higher salaries. I mention what happens with fewer than four distinct salaries (no row, or NULL if wrapped).

Q: ROW_NUMBER vs RANK vs DENSE_RANK?
A: ROW_NUMBER gives a unique sequence and breaks ties arbitrarily. RANK gives tied rows the same number and then skips numbers (1, 2, 2, 4). DENSE_RANK gives tied rows the same number with no gaps (1, 2, 2, 3). For "Nth highest value" use DENSE_RANK; for "one row per group" use ROW_NUMBER with a deterministic tie-breaker.

Q: What is the difference between a window function and GROUP BY?
A: GROUP BY collapses rows into one per group, so you lose the detail rows. A window function computes over a window of related rows and returns a value for every row, so you can show detail and aggregate side by side. It is defined with OVER, optionally PARTITION BY, ORDER BY and a frame.

Q: Why can't you use a window function in the WHERE clause?
A: Logical evaluation order is FROM, WHERE, GROUP BY, HAVING, then SELECT (where window functions are computed), then ORDER BY. WHERE runs before the window value exists, so you compute the window in a subquery or CTE and filter in the outer query.

Q: How would you find the highest-paid employee in each department?
A: `ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC, id)` in a subquery and keep `rn = 1`. Use `RANK` or `DENSE_RANK` instead if all employees tied for the top should be returned.

Q: What do LAG and LEAD do?
A: They return the value from a previous or following row in the window order (with an optional offset and default), which is how you compute differences between consecutive rows, such as month-over-month change, without a self-join.

Q: How do you remove duplicate rows keeping one?
A: Number rows within each duplicate group with `ROW_NUMBER() OVER (PARTITION BY the_duplicate_columns ORDER BY id)` and delete the rows where the number is greater than 1 (using the engine's syntax for deleting via a CTE or by id).
````

## Knowledge check

````quiz
Q: Salaries are 100, 90, 90, 80. What does `DENSE_RANK() OVER (ORDER BY salary DESC)` give for 80?
- 2
+ 3
- 4
- It depends on the row order
E: Ties share rank 2 and the next rank is 3 with no gap. `RANK` would give 4.

Q: Which function can return a row that duplicates the 3rd highest value as the "4th"?
- DENSE_RANK
- RANK
+ ROW_NUMBER
- LAG
E: ROW_NUMBER counts every row, so duplicates occupy separate positions.

Q: Why does `WHERE DENSE_RANK() OVER (...) = 4` fail?
+ Window functions are evaluated after WHERE, so they must be computed in a subquery or CTE
- DENSE_RANK needs GROUP BY
- OVER cannot contain ORDER BY
- It only works in Oracle
E: Wrap the ranking in a subquery and filter the outer query.
````

## Quick revision

- Window function = aggregate or rank per row, rows are kept. `OVER (PARTITION BY ... ORDER BY ...)`.
- Nth highest **value**: `DENSE_RANK`. `ROW_NUMBER` for one-per-group (add a tie-breaker).
- Five ways: DENSE_RANK, `LIMIT/OFFSET`, correlated subquery, `MAX` below `MAX`, Java streams.
- Cannot filter on a window function in `WHERE`: use a subquery or CTE.
- **Trap:** the default frame with `ORDER BY` includes tied peers.
