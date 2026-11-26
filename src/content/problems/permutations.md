---
id: permutations
title: Permutations
difficulty: medium
pattern: Backtracking
frequency: high
companies: epam
tags: backtracking, recursion, used array
summary: Generate all orderings of distinct numbers with choose, explore, un-choose.
---

## Problem

Given an array `nums` of **distinct** integers, return all possible permutations in any order.

## Examples

| Input | Output |
| --- | --- |
| `[1,2,3]` | `[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]]` |
| `[0,1]` | `[[0,1],[1,0]]` |

## Constraints

- `1 <= nums.length <= 6`
- all integers are distinct

## Hints

1. Build a permutation one position at a time. What are your choices at each position?
2. Track which elements are already used.
3. After exploring a choice you must undo it before trying the next.

## Approach

Backtracking template: **choose, explore, un-choose**. Keep the current `path` and a `used[]` array. At depth `n` record a copy of `path`. Otherwise loop over all indices: skip used ones, mark one used, append it, recurse, then remove it and unmark it. The recursion tree has n! leaves.

## Brute force

There is no cheaper approach to *generating* all permutations; the brute force alternative is generating all n^n sequences and filtering, which is much worse.

## Optimized solution

```java title="Permutations.java" run
import java.util.*;

public class Permutations {
    static List<List<Integer>> permute(int[] nums) {
        List<List<Integer>> res = new ArrayList<>();
        backtrack(nums, new boolean[nums.length], new ArrayList<>(), res);
        return res;
    }

    static void backtrack(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> res) {
        if (path.size() == nums.length) { res.add(new ArrayList<>(path)); return; }   // copy the path!
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;
            used[i] = true; path.add(nums[i]);                   // choose
            backtrack(nums, used, path, res);                    // explore
            path.remove(path.size() - 1); used[i] = false;       // un-choose
        }
    }

    public static void main(String[] args) {
        System.out.println(permute(new int[]{1, 2, 3}));
        System.out.println(permute(new int[]{0, 1}));
    }
}
```

```output
[[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]
[[0, 1], [1, 0]]
```

## Complexity

- **Time:** O(n · n!) (n! permutations, each copied in O(n)). **Space:** O(n) recursion plus the output.

## Edge cases

- Single element.
- Forgetting to copy `path` when adding it to the result (every entry would end up empty).
- Duplicates in the input need sorting plus a skip rule (Permutations II).
