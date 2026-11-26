---
id: max-consecutive-ones-iii
title: Max Consecutive Ones III
difficulty: medium
pattern: Sliding window
frequency: high
companies: epam
tags: sliding window, at most k, binary array
summary: Longest run of ones if you may flip at most k zeros.
---

## Problem

Given a binary array `nums` and an integer `k`, return the maximum number of consecutive `1`s if you can flip at most `k` zeros.

## Examples

| Input | Output |
| --- | --- |
| `nums = [1,1,1,0,0,0,1,1,1,1,0], k = 2` | `6` |
| `nums = [0,0,1,1,0,0,1,1,1,0,1,1,0,0,0,1,1,1,1], k = 3` | `10` |

## Constraints

- `1 <= nums.length <= 10^5`
- `nums[i]` is `0` or `1`, `0 <= k <= nums.length`

## Hints

1. Rephrase it: the longest window containing at most k zeros.
2. Expand the right edge; count zeros inside the window.
3. If zeros exceed k, move the left edge until valid again.

## Approach

"Flip at most k zeros" is the same as "find the longest subarray containing **at most k zeros**". Expand `right` each step and count zeros in the window. While the count exceeds `k`, shrink from `left` (decrementing the count when a zero leaves). After restoring validity the window length `right - left + 1` is a candidate answer. This **expand, then shrink while invalid** pattern covers many sliding-window problems.

## Brute force

For every start index extend until more than k zeros appear: O(n²).

## Optimized solution

```java title="MaxConsecutiveOnes.java" run
public class MaxConsecutiveOnes {
    static int longestOnes(int[] nums, int k) {
        int left = 0, zeros = 0, best = 0;
        for (int right = 0; right < nums.length; right++) {
            if (nums[right] == 0) zeros++;
            while (zeros > k) {                                  // window invalid: shrink
                if (nums[left] == 0) zeros--;
                left++;
            }
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(longestOnes(new int[]{1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0}, 2));
        System.out.println(longestOnes(new int[]{0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1}, 3));
        System.out.println(longestOnes(new int[]{0, 0, 0}, 0));
    }
}
```

```output
6
10
0
```

## Complexity

- **Time:** O(n) (each pointer moves at most n times). **Space:** O(1).

## Edge cases

- `k = 0`: longest run of existing ones.
- All ones, or all zeros with `k` large.
- `k >= number of zeros`: the whole array.
