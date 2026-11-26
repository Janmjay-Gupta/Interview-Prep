---
id: lru-cache
title: LRU Cache
difficulty: medium
pattern: Design
frequency: high
companies: 
tags: design, hash map, doubly linked list, O(1)
summary: Design a cache with O(1) get and put that evicts the least recently used entry.
---

## Problem

Design a data structure `LRUCache(capacity)` with `get(key)` returning the value or `-1`, and `put(key, value)` that inserts or updates and, when the capacity is exceeded, evicts the **least recently used** key. Both operations must run in O(1) average time.

## Examples

| Operations | Result |
| --- | --- |
| `put(1,1) put(2,2) get(1)` | `1` |
| `put(3,3)` (evicts key 2), `get(2)` | `-1` |
| `put(4,4)` (evicts key 1), `get(1)`, `get(3)`, `get(4)` | `-1`, `3`, `4` |

## Constraints

- `1 <= capacity <= 3000`
- up to 2 * 10^5 operations

## Hints

1. A hash map gives O(1) lookup but no usage order. What gives O(1) reordering?
2. A doubly linked list lets you move a node to the front in O(1) if you hold the node.
3. Store `key -> node` in the map. Most recent at the head, least recent at the tail.

## Approach

Combine a `HashMap<key, Node>` with a **doubly linked list** ordered by recency (head = most recent, tail = least recent). `get`: look up the node, move it to the head, return the value. `put`: if the key exists, update it and move to head; otherwise, if full, remove the tail node (and its map entry), then insert a new node at the head. **Sentinel** head and tail nodes remove null checks. In Java the shortcut is `LinkedHashMap` with `accessOrder = true` and an overridden `removeEldestEntry`, which interviewers often accept after you explain the manual version.

## Brute force

Keep a list or array of keys and scan to find and move the used key: O(n) per operation.

## Optimized solution

```java title="LruCacheDemo.java" run
import java.util.*;

public class LruCacheDemo {
    static class LRUCache {
        class Node {
            int key, val; Node prev, next;
            Node(int key, int val) { this.key = key; this.val = val; }
        }
        final int capacity;
        final Map<Integer, Node> map = new HashMap<>();
        final Node head = new Node(0, 0), tail = new Node(0, 0);   // sentinels

        LRUCache(int capacity) { this.capacity = capacity; head.next = tail; tail.prev = head; }

        int get(int key) {
            Node n = map.get(key);
            if (n == null) return -1;
            unlink(n); addFront(n);
            return n.val;
        }

        void put(int key, int value) {
            Node n = map.get(key);
            if (n != null) { n.val = value; unlink(n); addFront(n); return; }
            if (map.size() == capacity) {                           // evict least recently used
                Node lru = tail.prev;
                unlink(lru); map.remove(lru.key);
            }
            n = new Node(key, value);
            map.put(key, n); addFront(n);
        }

        void unlink(Node n) { n.prev.next = n.next; n.next.prev = n.prev; }
        void addFront(Node n) { n.next = head.next; n.prev = head; head.next.prev = n; head.next = n; }
    }

    // The short Java version
    static <K, V> Map<K, V> lruMap(int capacity) {
        return new LinkedHashMap<>(16, 0.75f, true) {
            @Override protected boolean removeEldestEntry(Map.Entry<K, V> eldest) { return size() > capacity; }
        };
    }

    public static void main(String[] args) {
        LRUCache c = new LRUCache(2);
        c.put(1, 1); c.put(2, 2);
        System.out.println(c.get(1));
        c.put(3, 3);
        System.out.println(c.get(2));
        c.put(4, 4);
        System.out.println(c.get(1) + " " + c.get(3) + " " + c.get(4));

        Map<Integer, String> m = lruMap(2);
        m.put(1, "a"); m.put(2, "b"); m.get(1); m.put(3, "c");
        System.out.println(m.keySet());
    }
}
```

```output
1
-1
-1 3 4
[1, 3]
```

## Complexity

- **Time:** O(1) average for `get` and `put`. **Space:** O(capacity).

## Edge cases

- Capacity 1.
- `put` on an existing key (update and refresh, no eviction).
- Not thread-safe: wrap with a lock or use Caffeine for production.
- Follow-ups: TTL expiry, LFU cache.
