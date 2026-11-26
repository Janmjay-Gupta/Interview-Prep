---
id: container-with-most-water
title: Container With Most Water
difficulty: medium
pattern: Two pointers
frequency: high
companies: epam
tags: two pointers, greedy, area
summary: Pick two lines that hold the most water. Shrink from the shorter side.
---

## Problem

Given an array `height` where `height[i]` is the height of a vertical line at position `i`, choose two lines that, together with the x-axis, form a container holding the most water. Return the maximum area.

## Examples

| Input | Output |
| --- | --- |
| `[1,8,6,2,5,4,8,3,7]` | `49` (lines at index 1 and 8) |
| `[1,1]` | `1` |

## Constraints

- `2 <= height.length <= 10^5`
- `0 <= height[i] <= 10^4`

## Hints

1. Area = width x min(left, right). What is the widest container?
2. Start with the widest and think about which line you can safely discard.
3. Moving the taller line can never help. Why?

## Approach

Start with pointers at both ends (maximum width). The area is limited by the **shorter** line. Moving the taller pointer inward reduces the width and cannot raise the limiting height, so it can only make things worse. Therefore always move the pointer at the **shorter** line inward, hoping for a taller one, and track the best area seen.

## Brute force

Try every pair of lines: O(n²).

## Optimized solution

```java title="ContainerWithMostWater.java" run
public class ContainerWithMostWater {
    static int maxArea(int[] height) {
        int lo = 0, hi = height.length - 1, best = 0;
        while (lo < hi) {
            int area = (hi - lo) * Math.min(height[lo], height[hi]);
            best = Math.max(best, area);
            if (height[lo] < height[hi]) lo++; else hi--;       // discard the shorter side
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(maxArea(new int[]{1, 8, 6, 2, 5, 4, 8, 3, 7}));
        System.out.println(maxArea(new int[]{1, 1}));
        System.out.println(maxArea(new int[]{4, 3, 2, 1, 4}));
    }
}
```

```output
49
1
16
```

## Complexity

- **Time:** O(n). **Space:** O(1).

## Edge cases

- Two lines only.
- Zero heights.
- Equal heights: moving either pointer is fine.
- Common mistake: using the sum or the max of the heights instead of the min.
