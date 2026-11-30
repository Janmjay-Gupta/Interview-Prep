---
id: second-non-repeating-character
title: Second non-repeating character
difficulty: easy
pattern: Hashing
frequency: high
companies: epam
tags: frequency count, linkedhashmap, kth unique
summary: Find the second character that appears exactly once, then generalise to the k-th. Reported in a recent EPAM Round 2.
---

## Problem

Given a string `s`, return the **second** character (in order of appearance) that occurs **exactly once** in the whole string, or report that there is none. Then generalise to the k-th such character.

## Examples

| Input | Output | Why |
| --- | --- | --- |
| `"swiss"` | `i` | `s` repeats; the unique characters in order are `w`, `i` |
| `"aabbcdde"` | `e` | unique characters in order: `c`, `e` |
| `"abc"` | `b` | unique: `a`, `b`, `c` |
| `"aabb"` | none | no unique character at all |
| `"swiss"`, k = 3 | none | only two unique characters |

## Constraints

- `0 <= s.length <= 10^5`
- Clarify: lowercase letters only, or any Unicode? Return the character or its index?

## Hints

1. How is this different from "first non-repeating character"? What extra thing must you remember?
2. A character is unique only after you have seen the *whole* string. So count first, then scan.
3. Scan in original order and count how many unique characters you have passed.

## Approach

It is the first non-repeating character problem with a counter. **Pass 1:** count every character (an `int[]` for a small alphabet, or a `HashMap`). **Pass 2:** walk the string in its **original order**; each time the current character has count 1, decrement `k`; when `k` reaches 0 you have the k-th unique character. The second pass must iterate over the *string* (or a `LinkedHashMap`), not an ordinary `HashMap`, because only the string preserves the order of appearance.

## Brute force

For each character, scan the rest of the string for duplicates, tracking how many unique characters you found: O(n²).

## Optimized solution

```java title="SecondNonRepeating.java" run
import java.util.*;
import java.util.stream.Collectors;

public class SecondNonRepeating {
    /** k-th character (1-based) that occurs exactly once, in order of appearance; null if there are fewer than k. */
    static Character kthNonRepeating(String s, int k) {
        Map<Character, Integer> count = new HashMap<>();
        for (char c : s.toCharArray()) count.merge(c, 1, Integer::sum);       // pass 1: count everything
        for (char c : s.toCharArray()) {                                       // pass 2: original order
            if (count.get(c) == 1 && --k == 0) return c;
        }
        return null;
    }

    static Character second(String s) { return kthNonRepeating(s, 2); }

    /** The same idea with Streams: insertion-ordered counts, keep the unique ones, skip the first. */
    static Optional<Character> secondWithStreams(String s) {
        return s.chars().mapToObj(c -> (char) c)
            .collect(Collectors.groupingBy(c -> c, LinkedHashMap::new, Collectors.counting()))
            .entrySet().stream()
            .filter(e -> e.getValue() == 1)
            .map(Map.Entry::getKey)
            .skip(1)
            .findFirst();
    }

    public static void main(String[] args) {
        for (String s : new String[]{"swiss", "aabbcdde", "abc", "aabb", ""})
            System.out.println("\"" + s + "\" -> " + second(s) + " / " + secondWithStreams(s).orElse(null));
        System.out.println("swiss, k=3 -> " + kthNonRepeating("swiss", 3));
        System.out.println("index of the second unique in swiss -> " + "swiss".indexOf(second("swiss")));
    }
}
```

```output
"swiss" -> i / i
"aabbcdde" -> e / e
"abc" -> b / b
"aabb" -> null / null
"" -> null / null
swiss, k=3 -> null
index of the second unique in swiss -> 2
```

## Complexity

- **Time:** O(n). **Space:** O(k) for k distinct characters (O(1) for a fixed alphabet).

## Edge cases

- Fewer than two unique characters (return `null`/`-1`/Optional.empty and say which).
- Empty string.
- A character that appears once at the start and again later is **not** unique.
- Case sensitivity (`A` vs `a`) and Unicode (code points vs `char`).
- Using a plain `HashMap` for the ordered pass gives a wrong order.
