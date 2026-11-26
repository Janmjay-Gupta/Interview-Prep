---
id: group-anagrams
title: Group Anagrams
difficulty: medium
pattern: Hashing
frequency: high
companies: epam
tags: hash map, sorting, canonical key
summary: Group words that are anagrams of each other using a canonical key.
---

## Problem

Given an array of strings, group the anagrams together. Return the groups in any order.

## Examples

| Input | Output |
| --- | --- |
| `["eat","tea","tan","ate","nat","bat"]` | `[["eat","tea","ate"],["tan","nat"],["bat"]]` |
| `[""]` | `[[""]]` |

## Constraints

- `1 <= strs.length <= 10^4`
- `0 <= strs[i].length <= 100`, lowercase letters

## Hints

1. What do all anagrams of a word have in common?
2. Find a *canonical form* that is identical for every anagram.
3. Two options: sort the letters, or count them.

## Approach

Anagrams share the same multiset of letters, so any canonical representation of that multiset can be a map key. **Option A:** sort the characters (`"eat"` becomes `"aet"`), O(k log k) per word. **Option B:** use a 26-slot count array turned into a key string, O(k) per word. Put each word in the list stored under its key.

## Brute force

Compare every pair of words with an anagram check: O(n² · k).

## Optimized solution

```java title="GroupAnagrams.java" run
import java.util.*;

public class GroupAnagrams {
    static List<List<String>> group(String[] words) {
        Map<String, List<String>> groups = new LinkedHashMap<>();
        for (String w : words) {
            char[] chars = w.toCharArray();
            Arrays.sort(chars);
            groups.computeIfAbsent(new String(chars), k -> new ArrayList<>()).add(w);
        }
        return new ArrayList<>(groups.values());
    }

    static String countKey(String w) {                       // O(k) alternative key
        int[] c = new int[26];
        for (char ch : w.toCharArray()) c[ch - 'a']++;
        return Arrays.toString(c);
    }

    public static void main(String[] args) {
        System.out.println(group(new String[]{"eat", "tea", "tan", "ate", "nat", "bat"}));
        System.out.println(group(new String[]{""}));
        System.out.println(countKey("eat").equals(countKey("tea")));
    }
}
```

```output
[[eat, tea, ate], [tan, nat], [bat]]
[[]]
true
```

## Complexity

- **Time:** O(n · k log k) with sorting, O(n · k) with counting. **Space:** O(n · k).

## Edge cases

- Empty strings group together.
- A single word.
- Words of different lengths can never be anagrams (the keys differ automatically).
