---
id: currency-conversion
title: Minimum Currency Conversions
difficulty: medium
pattern: Graph BFS
frequency: high
companies: epam
tags: graph, bfs, shortest path, adjacency list
summary: Fewest conversions from a source currency to a target using BFS. A reported EPAM problem.
---

## Problem

You are given a list of currency conversion pairs such as `["USD","EUR"]`, meaning one can be converted to the other. Find the **minimum number of conversions** needed to convert `source` into `target`, or `-1` if impossible. (Clarify with the interviewer whether pairs work in both directions; here they do.)

## Examples

| Pairs | Source to target | Output |
| --- | --- | --- |
| `USD-EUR, EUR-GBP, GBP-INR, USD-JPY` | `USD` to `INR` | `3` |
| same | `USD` to `USD` | `0` |
| same | `USD` to `XYZ` | `-1` |

## Constraints

- Up to 10^4 pairs, currency codes are non-empty strings.

## Hints

1. Model currencies as nodes and pairs as edges.
2. "Minimum number of steps" in an unweighted graph is a classic BFS signal.
3. Mark visited nodes so cycles do not loop forever.

## Approach

Build an adjacency list `Map<String, List<String>>` (add both directions for undirected pairs). Run **BFS** from the source, storing the distance of each visited currency. BFS explores nodes in order of increasing distance, so the first time you reach `target` is the shortest path. Return `-1` if the queue empties first. DFS would not guarantee the minimum.

## Brute force

Enumerate all simple paths with DFS and keep the shortest: exponential in the worst case.

## Optimized solution

```java title="CurrencyConversion.java" run
import java.util.*;

public class CurrencyConversion {
    static int minConversions(List<String[]> pairs, String source, String target) {
        Map<String, List<String>> graph = new HashMap<>();
        for (String[] p : pairs) {
            graph.computeIfAbsent(p[0], k -> new ArrayList<>()).add(p[1]);
            graph.computeIfAbsent(p[1], k -> new ArrayList<>()).add(p[0]);
        }
        if (source.equals(target)) return 0;
        Deque<String> queue = new ArrayDeque<>(List.of(source));
        Map<String, Integer> dist = new HashMap<>(Map.of(source, 0));
        while (!queue.isEmpty()) {
            String cur = queue.poll();
            for (String next : graph.getOrDefault(cur, List.of())) {
                if (dist.containsKey(next)) continue;            // visited
                dist.put(next, dist.get(cur) + 1);
                if (next.equals(target)) return dist.get(next);
                queue.add(next);
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        List<String[]> pairs = List.of(new String[]{"USD", "EUR"}, new String[]{"EUR", "GBP"},
            new String[]{"GBP", "INR"}, new String[]{"USD", "JPY"});
        System.out.println(minConversions(pairs, "USD", "INR"));
        System.out.println(minConversions(pairs, "USD", "USD"));
        System.out.println(minConversions(pairs, "USD", "XYZ"));
    }
}
```

```output
3
0
-1
```

## Complexity

- **Time:** O(V + E). **Space:** O(V + E).

## Edge cases

- Source equals target (0).
- Unknown currency (not in the graph).
- Disconnected components.
- Directed pairs or weighted rates (best exchange rate): a different problem (Dijkstra / Bellman-Ford); ask which is intended.
