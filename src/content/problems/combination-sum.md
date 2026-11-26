---
id: combination-sum
title: Combination Sum
difficulty: medium
pattern: Backtracking
frequency: high
companies: epam
tags: backtracking, combinations, reuse allowed
summary: All combinations that sum to a target when numbers may be reused. Includes the "candidates 1..K" variant.
---

## Problem

Given an array of distinct positive integers `candidates` and a `target`, return all unique combinations whose numbers sum to `target`. The same number may be used **any number of times**. A reported variant gives a number `K` and uses the candidates `1..K`.

## Examples

| Input | Output |
| --- | --- |
| `candidates = [2,3,6,7], target = 7` | `[[2,2,3],[7]]` |
| `candidates = [2,3,5], target = 8` | `[[2,2,2,2],[2,3,3],[3,5]]` |
| `K = 4, target = 5` (candidates 1..4) | `[[1,1,1,1,1],[1,1,1,2],[1,1,3],[1,2,2],[1,4],[2,3]]` |

## Constraints

- `1 <= candidates.length <= 30`, values `2..40`, distinct
- `1 <= target <= 40`

## Hints

1. Each step either picks a candidate or moves on. How do you avoid [2,3] and [3,2] both appearing?
2. Only allow choosing candidates from the current index onward.
3. Reuse is allowed, so recurse with the *same* index after choosing.

## Approach

DFS with a `start` index. At each call, loop `i` from `start`: if `candidates[i]` fits in the remaining target, choose it and recurse with **`i`** (not `i + 1`, because reuse is allowed), then un-choose. Restricting later choices to indices `>= start` makes combinations non-decreasing, which removes permutations of the same set. Sort first and `break` when a candidate exceeds the remaining target to prune. For the `1..K` variant build the candidates `1..K` and call the same method.

## Brute force

Generate all sequences of candidates and de-duplicate sorted copies: exponential and wasteful.

## Optimized solution

```java title="CombinationSum.java" run
import java.util.*;
import java.util.stream.IntStream;

public class CombinationSum {
    static List<List<Integer>> combinationSum(int[] candidates, int target) {
        int[] c = candidates.clone();
        Arrays.sort(c);
        List<List<Integer>> res = new ArrayList<>();
        dfs(c, 0, target, new ArrayList<>(), res);
        return res;
    }

    static void dfs(int[] c, int start, int remain, List<Integer> path, List<List<Integer>> res) {
        if (remain == 0) { res.add(new ArrayList<>(path)); return; }
        for (int i = start; i < c.length; i++) {
            if (c[i] > remain) break;                            // sorted: no later candidate fits either
            path.add(c[i]);
            dfs(c, i, remain - c[i], path, res);                 // i, not i + 1: reuse allowed
            path.remove(path.size() - 1);
        }
    }

    public static void main(String[] args) {
        System.out.println(combinationSum(new int[]{2, 3, 6, 7}, 7));
        System.out.println(combinationSum(new int[]{2, 3, 5}, 8));
        System.out.println(combinationSum(IntStream.rangeClosed(1, 4).toArray(), 5));   // candidates 1..K variant
    }
}
```

```output
[[2, 2, 3], [7]]
[[2, 2, 2, 2], [2, 3, 3], [3, 5]]
[[1, 1, 1, 1, 1], [1, 1, 1, 2], [1, 1, 3], [1, 2, 2], [1, 4], [2, 3]]
```

## Complexity

- **Time:** bounded by O(2^target) in the worst case (more precisely, the number of valid combinations times their length). **Space:** O(target / min(candidate)) recursion depth.

## Edge cases

- No combination exists (empty list).
- Candidate larger than the target.
- Passing `i + 1` instead of `i` silently disallows reuse.
- Variant "each number used once" (Combination Sum II): recurse with `i + 1` and skip duplicates.
