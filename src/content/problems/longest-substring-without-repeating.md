---
id: longest-substring-without-repeating
title: Longest Substring Without Repeating Characters
difficulty: medium
pattern: Sliding window
frequency: high
companies: epam
tags: sliding window, hash map, substring
summary: Longest substring with all distinct characters in O(n). Reported in EPAM Round 1.
---

## Problem

Given a string `s`, return the length of the longest substring that contains no repeated characters.

## Examples

| Input | Output | Substring |
| --- | --- | --- |
| `"abcadcbb"` | `4` | `"bcad"` |
| `"pwwkew"` | `3` | `"wke"` |
| `"bbbbb"` | `1` | `"b"` |

## Constraints

- `0 <= s.length <= 5 * 10^4`

## Hints

1. A substring is a contiguous window. Can you grow and shrink a window while scanning once?
2. What do you do when the new character is already inside the window?
3. Instead of shrinking one step at a time, jump the left edge past the previous occurrence.

## Approach

Maintain a window `[left, right]` with all distinct characters. Store the **last index** of each character. When `s[right]` was last seen at an index `>= left`, move `left` to `lastIndex + 1` (skipping the repeat). Record the last index of the current character and update the best length `right - left + 1`. Each index moves forward only, so the scan is linear.

## Brute force

Check every substring for uniqueness: O(n³), or O(n²) with a set per start index.

## Optimized solution

```java title="LongestSubstring.java" run
import java.util.*;

public class LongestSubstring {
    static int lengthOfLongest(String s) {
        Map<Character, Integer> last = new HashMap<>();
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            Integer prev = last.get(c);
            if (prev != null && prev >= left) left = prev + 1;      // jump past the earlier duplicate
            last.put(c, right);
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    public static void main(String[] args) {
        for (String s : new String[]{"abcadcbb", "pwwkew", "bbbbb", ""})
            System.out.println("\"" + s + "\" -> " + lengthOfLongest(s));
    }
}
```

```output
"abcadcbb" -> 4
"pwwkew" -> 3
"bbbbb" -> 1
"" -> 0
```

## Complexity

- **Time:** O(n). **Space:** O(min(n, alphabet size)).

## Edge cases

- Empty string.
- A repeated character that is *outside* the current window (the `prev >= left` check).
- All unique characters.
- Mistake: moving `left` backwards.
