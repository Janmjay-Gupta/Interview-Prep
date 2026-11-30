---
id: nth-highest-salary
title: Nth highest salary (Java)
difficulty: medium
pattern: Heap / sorting
frequency: high
companies: epam
tags: sorting, treeset, priority queue, nth largest distinct
summary: Find the Nth highest distinct salary in Java three ways, the Java companion to the SQL version.
---

## Problem

Given an array of salaries (with duplicates) and an integer `n`, return the **n-th highest distinct** salary, or `-1` if there are fewer than `n` distinct salaries. The SQL version of this question uses `DENSE_RANK`, see the window functions topic.

## Examples

| Salaries | n | Output |
| --- | --- | --- |
| `[90000, 70000, 120000, 85000, 95000, 90000, 110000, 70000]` | `4` | `90000` |
| same | `1` | `120000` |
| same | `9` | `-1` |

## Constraints

- `1 <= salaries.length <= 10^5`, `1 <= n`
- Salaries are non-negative integers; duplicates are common.

## Hints

1. "Distinct" matters: the two 90000 salaries count once. How do you remove duplicates cheaply?
2. If you sort the distinct values descending, which index is the answer?
3. Do you need to sort everything to find the 4th highest? What structure keeps only the top n?

## Approach

**1. Sort distinct values:** put salaries into a `TreeSet` (sorted, unique), walk from the largest down and return the n-th: O(m log m) for m salaries. **2. Min-heap of size n over distinct values:** keep the n largest distinct values seen; the top of the heap (the smallest of the kept ones) is the n-th highest once n distinct values exist: O(m log n), better when n is small. **3. Quickselect** gives O(m) average but is rarely needed. Always dedupe first, otherwise ties distort the rank, which is the same reason SQL uses `DENSE_RANK`, not `ROW_NUMBER`.

## Brute force

Sort the whole array and index it: wrong with duplicates unless you dedupe first; O(m log m).

## Optimized solution

```java title="NthHighestSalary.java" run
import java.util.*;
import java.util.stream.Collectors;

public class NthHighestSalary {
    /** Approach 1: distinct values in a TreeSet, walk from the top. */
    static int viaTreeSet(int[] salaries, int n) {
        TreeSet<Integer> distinct = new TreeSet<>();
        for (int s : salaries) distinct.add(s);
        int rank = 0;
        for (int s : distinct.descendingSet()) if (++rank == n) return s;
        return -1;
    }

    /** Approach 2: min-heap that keeps only the n largest DISTINCT values. */
    static int viaHeap(int[] salaries, int n) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();     // min-heap
        Set<Integer> inHeap = new HashSet<>();                   // avoid duplicates in the heap
        for (int s : salaries) {
            if (inHeap.contains(s)) continue;
            if (heap.size() < n) { heap.add(s); inHeap.add(s); }
            else if (s > heap.peek()) { inHeap.remove(heap.poll()); heap.add(s); inHeap.add(s); }
        }
        return heap.size() == n ? heap.peek() : -1;
    }

    /** Approach 3: Streams. */
    static int viaStreams(int[] salaries, int n) {
        return Arrays.stream(salaries).boxed().distinct().sorted(Comparator.reverseOrder())
            .skip(n - 1).findFirst().orElse(-1);
    }

    public static void main(String[] args) {
        int[] salaries = {90000, 70000, 120000, 85000, 95000, 90000, 110000, 70000};
        for (int n : new int[]{1, 4, 6, 9}) {
            System.out.println("n=" + n + " -> treeSet=" + viaTreeSet(salaries, n) + " heap=" + viaHeap(salaries, n) + " streams=" + viaStreams(salaries, n));
        }
        System.out.println("all ties: " + viaHeap(new int[]{5, 5, 5}, 2) + " (only one distinct value)");
    }
}
```

```output
n=1 -> treeSet=120000 heap=120000 streams=120000
n=4 -> treeSet=90000 heap=90000 streams=90000
n=6 -> treeSet=70000 heap=70000 streams=70000
n=9 -> treeSet=-1 heap=-1 streams=-1
all ties: -1 (only one distinct value)
```

## Complexity

- **TreeSet:** O(m log m) time, O(d) space for d distinct values. **Heap:** O(m log n) time, O(n) space. **Streams:** O(m log m).

## Edge cases

- Fewer than `n` distinct values (return `-1`, `null` or `Optional.empty`, and say which).
- All salaries equal.
- `n = 1` (the maximum).
- Negative or zero `n`.
- Mixing up "n-th highest *value*" with "the n-th row after sorting".
