---
id: four-sum
title: 4Sum and k-Sum
difficulty: medium
pattern: Two pointers
frequency: high
companies: 
tags: sorting, two pointers, recursion, k-sum
summary: From 3Sum to 4Sum to any k: fix one number, recurse, finish with two pointers.
---

## Problem

Given an integer array `nums` and a `target`, return all **unique** quadruplets `[a, b, c, d]` with `a + b + c + d == target`. Then generalise to k numbers.

## Examples

| Input | Output |
| --- | --- |
| `nums = [1,0,-1,0,-2,2], target = 0` | `[[-2,-1,1,2],[-2,0,0,2],[-1,0,0,1]]` |
| `nums = [2,2,2,2,2], target = 8` | `[[2,2,2,2]]` |

## Constraints

- `1 <= nums.length <= 200`
- `-10^9 <= nums[i], target <= 10^9` (sums can overflow `int`)

## Hints

1. Solve 3Sum first. What changes for 4Sum?
2. 4Sum = fix one element, then do 3Sum on the rest. 3Sum = fix one element, then Two Sum.
3. Write one recursive function `kSum(start, k, target)` with Two Sum (two pointers) as the base case.

## Approach

This is the **k-Sum template**. Sort once. `kSum(start, k, target)`: if `k == 2`, solve with two pointers. Otherwise, for each index `i` from `start` (skipping duplicates of the previous value), fix `nums[i]` and recurse with `kSum(i + 1, k - 1, target - nums[i])`, prepending `nums[i]` to every result. Use `long` for the target to avoid overflow. Prune early when the smallest possible sum already exceeds the target or the largest is too small.

## Brute force

k nested loops with a `Set` of sorted tuples to remove duplicates: O(n⁴) for 4Sum.

## Optimized solution

```java title="FourSum.java" run
import java.util.*;

public class FourSum {
    static List<List<Integer>> kSum(int[] n, int start, int k, long target) {
        List<List<Integer>> res = new ArrayList<>();
        if (start >= n.length) return res;
        if (k == 2) {                                           // base case: two pointers
            int lo = start, hi = n.length - 1;
            while (lo < hi) {
                long sum = (long) n[lo] + n[hi];
                if (sum == target) {
                    res.add(new ArrayList<>(List.of(n[lo], n[hi])));
                    lo++; hi--;
                    while (lo < hi && n[lo] == n[lo - 1]) lo++;
                    while (lo < hi && n[hi] == n[hi + 1]) hi--;
                } else if (sum < target) lo++;
                else hi--;
            }
            return res;
        }
        for (int i = start; i < n.length - k + 1; i++) {
            if (i > start && n[i] == n[i - 1]) continue;        // skip duplicate first element
            for (List<Integer> sub : kSum(n, i + 1, k - 1, target - n[i])) {
                sub.add(0, n[i]);
                res.add(sub);
            }
        }
        return res;
    }

    static List<List<Integer>> fourSum(int[] nums, int target) {
        int[] sorted = nums.clone();
        Arrays.sort(sorted);
        return kSum(sorted, 0, 4, target);
    }

    public static void main(String[] args) {
        System.out.println(fourSum(new int[]{1, 0, -1, 0, -2, 2}, 0));
        System.out.println(fourSum(new int[]{2, 2, 2, 2, 2}, 8));
        int[] five = {-2, -1, 0, 0, 1, 2};
        System.out.println(kSum(five, 0, 3, 0));                // the same function solves 3Sum
    }
}
```

```output
[[-2, -1, 1, 2], [-2, 0, 0, 2], [-1, 0, 0, 1]]
[[2, 2, 2, 2]]
[[-2, 0, 2], [-1, 0, 1]]
```

## Complexity

- **Time:** O(n^(k-1)) for k-Sum (O(n³) for 4Sum). **Space:** O(k) recursion depth plus the output.

## Edge cases

- Overflow: `1_000_000_000` four times exceeds `int`; keep the target as `long`.
- Duplicates at every level of the recursion.
- `n < k`: returns an empty list.
- Be ready to explain why `i < n - k + 1` is a safe loop bound.
