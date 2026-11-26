---
id: three-sum
title: 3Sum
difficulty: medium
pattern: Two pointers
frequency: high
tags: sorting, two pointers, duplicates, k-sum
summary: Find all unique triplets that sum to zero. The gateway to 4Sum and k-Sum.
---

## Problem

Given an integer array `nums`, return all **unique** triplets `[nums[i], nums[j], nums[k]]` such that `i`, `j`, `k` are distinct indices and `nums[i] + nums[j] + nums[k] == 0`. The answer must not contain duplicate triplets.

## Examples

| Input | Output |
| --- | --- |
| `[-1, 0, 1, 2, -1, -4]` | `[[-1, -1, 2], [-1, 0, 1]]` |
| `[0, 0, 0, 0]` | `[[0, 0, 0]]` |
| `[1, 2, 3]` | `[]` |

## Constraints

- `3 <= nums.length <= 3000`
- `-10^5 <= nums[i] <= 10^5`

## Hints

1. You already know Two Sum. If you fix one number, what is left to find?
2. Two Sum with two pointers needs a *sorted* array. What does sorting cost, and is it affordable here?
3. Duplicates are the real difficulty: when do you skip a value, for the fixed number and for the pointers?

## Approach

**The insight:** 3Sum is "fix one element, then solve Two Sum on what remains". Sorting makes Two Sum solvable with two pointers instead of a hash set, and sorting also puts duplicates next to each other so they are easy to skip.

1. Sort the array.
2. For each index `i`, treat `-nums[i]` as the target for the rest of the array.
3. Place `lo = i + 1` and `hi = n - 1`. If the sum is too small move `lo` right, if too large move `hi` left.
4. On a match, record it, then move both pointers and skip equal neighbours.
5. Skip a repeated `nums[i]` so the same first element is not used twice.
6. Early exit: once `nums[i] > 0` no triplet can sum to zero.

## Brute force

Three nested loops over all index triples, adding each valid triple to a `Set<List<Integer>>` of sorted triplets to remove duplicates. It is O(n³) time, which is too slow for n = 3000 (about 4.5 billion combinations).

## Optimized solution

```java title="ThreeSum.java" run
import java.util.*;

public class ThreeSum {
    static List<List<Integer>> threeSum(int[] nums) {
        Arrays.sort(nums);
        List<List<Integer>> res = new ArrayList<>();
        for (int i = 0; i < nums.length - 2; i++) {
            if (nums[i] > 0) break;                          // sorted: all later sums are positive
            if (i > 0 && nums[i] == nums[i - 1]) continue;   // skip duplicate first element
            int lo = i + 1, hi = nums.length - 1;
            while (lo < hi) {
                int sum = nums[i] + nums[lo] + nums[hi];
                if (sum == 0) {
                    res.add(List.of(nums[i], nums[lo], nums[hi]));
                    lo++; hi--;
                    while (lo < hi && nums[lo] == nums[lo - 1]) lo++;   // skip duplicate second
                    while (lo < hi && nums[hi] == nums[hi + 1]) hi--;   // skip duplicate third
                } else if (sum < 0) {
                    lo++;
                } else {
                    hi--;
                }
            }
        }
        return res;
    }

    public static void main(String[] args) {
        System.out.println(threeSum(new int[]{-1, 0, 1, 2, -1, -4}));
        System.out.println(threeSum(new int[]{0, 0, 0, 0}));
        System.out.println(threeSum(new int[]{1, 2, 3}));
    }
}
```

```output
[[-1, -1, 2], [-1, 0, 1]]
[[0, 0, 0]]
[]
```

## Complexity

- **Time:** O(n²). Sorting is O(n log n); the outer loop runs n times and each two-pointer sweep is O(n).
- **Space:** O(1) extra besides the output (O(log n) to O(n) for the sort, depending on the algorithm).

## Edge cases

- Fewer than 3 elements (guarded by the loop bound).
- All zeros: exactly one triplet, not many.
- All positives or all negatives: no answer, and the `nums[i] > 0` break exits early.
- Many duplicates such as `[-2, 0, 0, 2, 2]`: expect `[[-2, 0, 2]]` once.
