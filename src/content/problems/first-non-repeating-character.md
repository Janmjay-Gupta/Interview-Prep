---
id: first-non-repeating-character
title: First non-repeating character
difficulty: easy
pattern: Hashing
frequency: high
companies: epam
tags: frequency count, string
summary: Return the index of the first character that appears exactly once. A reported EPAM question (`swiss` gives `1`).
---

## Problem

Given a string `s`, return the **index** of the first character that does not repeat anywhere in the string, or `-1` if there is none.

## Examples

| Input | Output | Why |
| --- | --- | --- |
| `"swiss"` | `1` | `s` repeats, `w` appears once |
| `"leetcode"` | `0` | `l` appears once |
| `"loveleetcode"` | `2` | `v` is the first unique |
| `"aabb"` | `-1` | every character repeats |

## Constraints

- `1 <= s.length <= 10^5`
- `s` contains lowercase English letters (ask about Unicode).

## Hints

1. Can you decide "unique" without knowing the whole string first?
2. Count every character in one pass.
3. A second pass in original order finds the first count of 1.

## Approach

Two passes. Pass 1 counts occurrences of each character (an `int[26]` for lowercase letters, or a `HashMap` for general text). Pass 2 walks the string in order and returns the first index whose count is 1. Doing the second pass over the **string** (not the map) preserves the original order, which is the part a plain `HashMap` cannot give you.

## Brute force

For every character scan the rest of the string for a duplicate: O(n²).

## Optimized solution

```java title="FirstNonRepeating.java" run
import java.util.*;

public class FirstNonRepeating {
    static int firstUnique(String s) {
        int[] count = new int[26];
        for (char c : s.toCharArray()) count[c - 'a']++;
        for (int i = 0; i < s.length(); i++) if (count[s.charAt(i) - 'a'] == 1) return i;
        return -1;
    }

    // General version for any characters, using insertion-ordered counts
    static int firstUniqueAnyChar(String s) {
        Map<Character, Integer> counts = new LinkedHashMap<>();
        for (char c : s.toCharArray()) counts.merge(c, 1, Integer::sum);
        for (Map.Entry<Character, Integer> e : counts.entrySet()) if (e.getValue() == 1) return s.indexOf(e.getKey());
        return -1;
    }

    public static void main(String[] args) {
        for (String s : new String[]{"swiss", "leetcode", "loveleetcode", "aabb"})
            System.out.println(s + " -> " + firstUnique(s) + " / " + firstUniqueAnyChar(s));
    }
}
```

```output
swiss -> 1 / 1
leetcode -> 0 / 0
loveleetcode -> 2 / 2
aabb -> -1 / -1
```

## Complexity

- **Time:** O(n). **Space:** O(1) for 26 letters (O(k) for k distinct characters in the general version).

## Edge cases

- Empty string (return `-1`).
- All characters identical.
- Mixed case or non-letters: switch to the `Map` version.
- Follow-up: the Stream version uses `LinkedHashMap` + `counting()`, see the Stream drills.
