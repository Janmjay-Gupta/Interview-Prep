---
id: valid-parentheses
title: Valid Parentheses
difficulty: easy
pattern: Stack
frequency: medium
companies: 
tags: stack, matching brackets
summary: Check that brackets are closed in the correct order using a stack.
---

## Problem

Given a string containing only `()[]{}`, determine whether it is valid: every opening bracket is closed by the same type, in the correct order.

## Examples

| Input | Output |
| --- | --- |
| `"()[]{}"` | `true` |
| `"(]"` | `false` |
| `"([)]"` | `false` |
| `"{[]}"` | `true` |

## Constraints

- `1 <= s.length <= 10^4`

## Hints

1. The most recently opened bracket must be closed first. Which structure behaves like that?
2. Push openers; on a closer, compare with the top of the stack.
3. At the end the stack must be empty.

## Approach

Use a stack (LIFO). For an opening bracket, push the **expected closing** bracket. For a closing bracket, the stack must be non-empty and its top must equal the current character, otherwise the string is invalid; pop on a match. After the loop the string is valid only if the stack is empty (no unclosed openers).

## Brute force

Repeatedly remove `"()"`, `"[]"`, `"{}"` pairs from the string until nothing changes: O(n²).

## Optimized solution

```java title="ValidParentheses.java" run
import java.util.*;

public class ValidParentheses {
    static boolean isValid(String s) {
        Deque<Character> stack = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            switch (c) {
                case '(' -> stack.push(')');
                case '[' -> stack.push(']');
                case '{' -> stack.push('}');
                default -> { if (stack.isEmpty() || stack.pop() != c) return false; }
            }
        }
        return stack.isEmpty();
    }

    public static void main(String[] args) {
        for (String s : new String[]{"()[]{}", "(]", "([)]", "{[]}", "(", ")"})
            System.out.println(s + " -> " + isValid(s));
    }
}
```

```output
()[]{} -> true
(] -> false
([)] -> false
{[]} -> true
( -> false
) -> false
```

## Complexity

- **Time:** O(n). **Space:** O(n).

## Edge cases

- Odd length or a lone opener (stack not empty at the end).
- A closer first (`")"`): empty stack.
- Interleaved types `([)]`.
