---
id: longest-palindromic-substring
title: Longest Palindromic Substring
difficulty: medium
pattern: Expand around center
frequency: high
companies: epam
tags: palindrome, two pointers, string
summary: Expand from every possible center to find the longest palindrome.
---

## Problem

Given a string `s`, return the longest palindromic **substring** of `s`. If several have the same length, any one is acceptable.

## Examples

| Input | Output |
| --- | --- |
| `"babad"` | `"bab"` (or `"aba"`) |
| `"cbbd"` | `"bb"` |
| `"a"` | `"a"` |

## Constraints

- `1 <= s.length <= 1000`

## Hints

1. Every palindrome mirrors around a center. How many possible centers are there?
2. Odd length: the center is a character. Even length: the center is between two characters.
3. Expand outwards while the characters match.

## Approach

There are `2n - 1` centers (n characters and n-1 gaps). For each center expand `left` and `right` outward while `s[left] == s[right]`. Track the longest span found. This beats checking every substring and uses no extra memory. (Manacher's algorithm gives O(n) but is rarely expected.)

## Brute force

Check every substring with a palindrome test: O(n³). Dynamic programming over `(i, j)` is O(n²) time and space.

## Optimized solution

```java title="LongestPalindrome.java" run
public class LongestPalindrome {
    static String longestPalindrome(String s) {
        int start = 0, end = 0;
        for (int i = 0; i < s.length(); i++) {
            int len = Math.max(expand(s, i, i), expand(s, i, i + 1));   // odd and even centers
            if (len > end - start + 1) {
                start = i - (len - 1) / 2;
                end = i + len / 2;
            }
        }
        return s.substring(start, end + 1);
    }

    static int expand(String s, int left, int right) {
        while (left >= 0 && right < s.length() && s.charAt(left) == s.charAt(right)) { left--; right++; }
        return right - left - 1;                                  // length of the palindrome found
    }

    public static void main(String[] args) {
        System.out.println(longestPalindrome("babad"));
        System.out.println(longestPalindrome("cbbd"));
        System.out.println(longestPalindrome("a"));
        System.out.println(longestPalindrome("forgeeksskeegfor"));
    }
}
```

```output
bab
bb
a
geeksskeeg
```

## Complexity

- **Time:** O(n²). **Space:** O(1).

## Edge cases

- Single character, or all characters different (any single character).
- Even-length palindromes such as `"abba"` (needs the `i, i + 1` center).
- Entire string is a palindrome.
