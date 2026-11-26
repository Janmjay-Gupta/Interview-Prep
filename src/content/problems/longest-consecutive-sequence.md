---
id: longest-consecutive-sequence
title: Longest Consecutive Sequence
difficulty: medium
pattern: Hashing
frequency: high
companies: epam
tags: hash set, sequence start
summary: Length of the longest run of consecutive integers in O(n) without sorting.
---

## Problem

Given an unsorted array of integers `nums`, return the length of the longest sequence of **consecutive** integers (such as 1, 2, 3, 4). The algorithm must run in O(n) time.

## Examples

| Input | Output |
| --- | --- |
| `[100, 4, 200, 1, 3, 2]` | `4` (the run `1,2,3,4`) |
| `[0,3,7,2,5,8,4,6,0,1]` | `9` |
| `[]` | `0` |

## Constraints

- `0 <= nums.length <= 10^5`
- `-10^9 <= nums[i] <= 10^9`

## Hints

1. Sorting gives O(n log n). What data structure gives O(1) "is x present"?
2. From a number, can you cheaply extend upwards: x+1, x+2 ...?
3. To avoid recounting, only start counting from numbers that are the *beginning* of a run.

## Approach

Put every number in a `HashSet`. A number `x` is the **start** of a sequence only if `x - 1` is not in the set. For each start, walk `x+1, x+2, ...` while present and track the longest length. Every number is visited at most twice (once in the outer loop, once while being walked as part of one sequence), so the total work is O(n) even though there is a nested loop.

## Brute force

Sort the array, then scan counting runs and skipping duplicates: O(n log n). Acceptable in practice, but not what the question demands.

## Optimized solution

```java title="LongestConsecutive.java" run
import java.util.*;

public class LongestConsecutive {
    static int longest(int[] nums) {
        Set<Integer> set = new HashSet<>();
        for (int n : nums) set.add(n);
        int best = 0;
        for (int n : set) {
            if (set.contains(n - 1)) continue;                  // not the start of a run
            int len = 1;
            while (set.contains(n + len)) len++;
            best = Math.max(best, len);
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(longest(new int[]{100, 4, 200, 1, 3, 2}));
        System.out.println(longest(new int[]{0, 3, 7, 2, 5, 8, 4, 6, 0, 1}));
        System.out.println(longest(new int[]{}));
    }
}
```

```output
4
9
0
```

## Complexity

- **Time:** O(n) amortised. **Space:** O(n).

## Edge cases

- Duplicates (`0` appears twice above): the set removes them.
- Empty input.
- Large gaps and negative numbers.
- Why the inner `while` is not O(n²): it only runs from sequence starts.
