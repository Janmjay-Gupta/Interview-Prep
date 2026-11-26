---
id: merge-sorted-arrays
title: Merge Two Sorted Arrays
difficulty: easy
pattern: Two pointers
frequency: medium
companies: epam
tags: merge, two pointers, no built-ins
summary: Merge two sorted arrays without streams or sort calls. Reported in EPAM Java interviews.
---

## Problem

Given two sorted integer arrays `a` and `b`, return a new sorted array containing all elements of both. Do not use streams, `Arrays.sort` or other built-in helpers.

## Examples

| Input | Output |
| --- | --- |
| `a = [1,3,5]`, `b = [2,4,6,8]` | `[1,2,3,4,5,6,8]` |
| `a = []`, `b = [1]` | `[1]` |

## Constraints

- `0 <= a.length, b.length <= 10^5`
- Both arrays are sorted ascending.

## Hints

1. Which element of the result comes first?
2. Keep one pointer in each array and always take the smaller current element.
3. When one array is exhausted, copy the rest of the other.

## Approach

This is the merge step of merge sort. Keep indices `i` and `j`. Compare `a[i]` and `b[j]`, append the smaller to the result and advance that pointer. When one array runs out, copy the remainder of the other, which is already sorted. Use `<=` when comparing so equal elements keep their original order (stability).

## Brute force

Concatenate and sort: O((n + m) log(n + m)), ignores that the inputs are already sorted.

## Optimized solution

```java title="MergeSortedArrays.java" run
import java.util.Arrays;

public class MergeSortedArrays {
    static int[] merge(int[] a, int[] b) {
        int[] out = new int[a.length + b.length];
        int i = 0, j = 0, k = 0;
        while (i < a.length && j < b.length) out[k++] = (a[i] <= b[j]) ? a[i++] : b[j++];
        while (i < a.length) out[k++] = a[i++];
        while (j < b.length) out[k++] = b[j++];
        return out;
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(merge(new int[]{1, 3, 5}, new int[]{2, 4, 6, 8})));
        System.out.println(Arrays.toString(merge(new int[]{}, new int[]{1})));
        System.out.println(Arrays.toString(merge(new int[]{1, 1}, new int[]{1})));
    }
}
```

```output
[1, 2, 3, 4, 5, 6, 8]
[1]
[1, 1, 1]
```

## Complexity

- **Time:** O(n + m). **Space:** O(n + m) for the result (O(1) extra if merging in place into an array with spare capacity, filling from the back).

## Edge cases

- One or both arrays empty.
- Duplicates across arrays.
- Follow-up: merge into `a` in place when `a` has trailing space, by filling from the end.
