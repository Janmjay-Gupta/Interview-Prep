---
id: first-last-position
title: Find First and Last Position of Element in Sorted Array
difficulty: medium
pattern: Binary search
frequency: high
companies: epam
tags: binary search, lower bound, upper bound
summary: Two binary searches: the leftmost and the rightmost position of a target.
---

## Problem

Given an array `nums` sorted in non-decreasing order and a `target`, return `[first, last]` indices of `target`, or `[-1, -1]` if absent. The runtime must be O(log n).

## Examples

| Input | Output |
| --- | --- |
| `nums = [5,7,7,8,8,10], target = 8` | `[3, 4]` |
| `nums = [5,7,7,8,8,10], target = 6` | `[-1, -1]` |
| `nums = [], target = 0` | `[-1, -1]` |

## Constraints

- `0 <= nums.length <= 10^5`
- `nums` is sorted ascending.

## Hints

1. A plain binary search finds *an* occurrence. How do you find the first one?
2. Define a helper: the first index whose value is >= x (lower bound).
3. The last index of target is (lower bound of target + 1) minus 1.

## Approach

Write one helper `lowerBound(x)` returning the first index `i` with `nums[i] >= x` (or `n` if none), using a half-open binary search `[lo, hi)`. Then `first = lowerBound(target)`; if `first == n` or `nums[first] != target`, the target is absent. The last position is `lowerBound(target + 1) - 1`. Reusing the helper avoids off-by-one bugs.

## Brute force

Linear scan from both ends: O(n). A binary search followed by expanding left and right is O(n) in the worst case when all elements equal the target.

## Optimized solution

```java title="FirstLastPosition.java" run
import java.util.Arrays;

public class FirstLastPosition {
    // first index i with nums[i] >= x, or nums.length if none
    static int lowerBound(int[] nums, int x) {
        int lo = 0, hi = nums.length;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;                        // avoids int overflow
            if (nums[mid] < x) lo = mid + 1; else hi = mid;
        }
        return lo;
    }

    static int[] searchRange(int[] nums, int target) {
        int first = lowerBound(nums, target);
        if (first == nums.length || nums[first] != target) return new int[]{-1, -1};
        return new int[]{first, lowerBound(nums, target + 1) - 1};
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(searchRange(new int[]{5, 7, 7, 8, 8, 10}, 8)));
        System.out.println(Arrays.toString(searchRange(new int[]{5, 7, 7, 8, 8, 10}, 6)));
        System.out.println(Arrays.toString(searchRange(new int[]{}, 0)));
        System.out.println(Arrays.toString(searchRange(new int[]{2, 2, 2}, 2)));
    }
}
```

```output
[3, 4]
[-1, -1]
[-1, -1]
[0, 2]
```

## Complexity

- **Time:** O(log n). **Space:** O(1).

## Edge cases

- Empty array.
- Target smaller than all or larger than all elements.
- All elements equal the target.
- `mid = (lo + hi) / 2` can overflow for huge arrays; use `lo + (hi - lo) / 2`.
