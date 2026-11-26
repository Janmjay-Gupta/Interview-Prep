---
id: two-sum
title: Two Sum
difficulty: easy
pattern: Hashing
frequency: high
companies: 
tags: hash map, complement
summary: Find two indices whose values add up to a target in one pass.
---

## Problem

Given an array of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`. Exactly one solution exists and you may not use the same element twice.

## Examples

| Input | Output |
| --- | --- |
| `nums = [2, 7, 11, 15], target = 9` | `[0, 1]` |
| `nums = [3, 2, 4], target = 6` | `[1, 2]` |
| `nums = [3, 3], target = 6` | `[0, 1]` |

## Constraints

- `2 <= nums.length <= 10^4`
- `-10^9 <= nums[i], target <= 10^9`

## Hints

1. For each number, what exact value would complete the pair?
2. Looking that value up in the array again costs O(n). Is there a structure with O(1) lookup?
3. Store values you have already seen together with their index.

## Approach

For each element `x`, the partner must be `target - x` (the **complement**). Keep a map from value to index of elements already visited. At each element, check whether its complement is in the map; if so you have the pair, otherwise record the current element. One pass, so the pair is found as soon as the second element is reached.

## Brute force

Two nested loops trying every pair: O(n²) time, O(1) space. Fine for tiny inputs, too slow at 10^4 elements for repeated calls.

## Optimized solution

```java title="TwoSum.java" run
import java.util.*;

public class TwoSum {
    static int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();          // value -> index
        for (int i = 0; i < nums.length; i++) {
            Integer j = seen.get(target - nums[i]);            // complement already seen?
            if (j != null) return new int[]{j, i};
            seen.put(nums[i], i);
        }
        return new int[0];
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(twoSum(new int[]{2, 7, 11, 15}, 9)));
        System.out.println(Arrays.toString(twoSum(new int[]{3, 2, 4}, 6)));
        System.out.println(Arrays.toString(twoSum(new int[]{3, 3}, 6)));
    }
}
```

```output
[0, 1]
[1, 2]
[0, 1]
```

## Complexity

- **Time:** O(n). **Space:** O(n) for the map.

## Edge cases

- Duplicate values (`[3, 3]`): check the map *before* inserting the current element so an element is never paired with itself.
- Negative numbers and zero.
- Integer overflow if you compute sums instead of complements (use `long`).
