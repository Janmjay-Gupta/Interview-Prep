---
id: next-greater-element
title: Next Greater Element I
difficulty: easy
pattern: Monotonic stack
frequency: medium
companies: epam
tags: monotonic stack, hash map
summary: For each query value, find the next larger element to its right using a stack.
---

## Problem

`nums1` is a subset of `nums2` (all values distinct). For each `x` in `nums1`, find its position in `nums2` and return the first greater element to its **right** in `nums2`, or `-1` if none.

## Examples

| Input | Output |
| --- | --- |
| `nums1 = [4,1,2], nums2 = [1,3,4,2]` | `[-1, 3, -1]` |
| `nums1 = [2,4], nums2 = [1,2,3,4]` | `[3, -1]` |

## Constraints

- `1 <= nums1.length <= nums2.length <= 1000`
- all values are unique

## Hints

1. For one element a scan to the right works. What if you must answer for all elements fast?
2. Process `nums2` and keep a stack of elements still waiting for a greater element.
3. When a bigger element arrives, it resolves every smaller waiting element on top of the stack.

## Approach

Scan `nums2` once with a stack holding values that have not found their next greater element. For each `x`: while the stack is not empty and `x` is greater than the top, pop the top and record `next[top] = x`. Then push `x`. The stack stays in **decreasing** order (monotonic). Elements left on the stack have no greater element. Finally answer each query from the map.

## Brute force

For each query, locate it in `nums2` then scan right: O(n · m).

## Optimized solution

```java title="NextGreaterElement.java" run
import java.util.*;

public class NextGreaterElement {
    static int[] nextGreater(int[] nums1, int[] nums2) {
        Map<Integer, Integer> next = new HashMap<>();
        Deque<Integer> stack = new ArrayDeque<>();
        for (int x : nums2) {
            while (!stack.isEmpty() && stack.peek() < x) next.put(stack.pop(), x);
            stack.push(x);
        }
        int[] res = new int[nums1.length];
        for (int i = 0; i < nums1.length; i++) res[i] = next.getOrDefault(nums1[i], -1);
        return res;
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(nextGreater(new int[]{4, 1, 2}, new int[]{1, 3, 4, 2})));
        System.out.println(Arrays.toString(nextGreater(new int[]{2, 4}, new int[]{1, 2, 3, 4})));
    }
}
```

```output
[-1, 3, -1]
[3, -1]
```

## Complexity

- **Time:** O(n + m): each element is pushed and popped at most once. **Space:** O(n).

## Edge cases

- No greater element (stack leftovers).
- Strictly decreasing `nums2` (everything stays on the stack).
- Use `ArrayDeque`, not the legacy `Stack` class.
- Variant: circular array (iterate twice) and "daily temperatures" (store indices).
