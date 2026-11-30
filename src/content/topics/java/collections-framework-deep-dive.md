---
id: collections-framework-deep-dive
title: Collections Framework in depth: hierarchy, choices and traps
subject: java
group: collections
order: 0
level: Core
frequency: high
tags: collections framework, list, set, map, queue, deque, priorityqueue, linkedhashmap, treemap, enummap, immutable collections, arrays.aslist, sublist, comparable, comparator, big o
summary: The whole framework on one page: the interfaces, which implementation to choose and why, complexity, views versus copies, immutability, and the traps that interviewers love.
---

## The map of the framework

```mermaid
flowchart TB
  IT["Iterable"] --> C["Collection"]
  C --> L["List"]
  C --> S["Set"]
  C --> Q["Queue"]
  S --> SS["SortedSet / NavigableSet"]
  Q --> DQ["Deque"]
  L --> AL["ArrayList"]
  L --> LL["LinkedList"]
  S --> HS["HashSet"]
  HS --> LHS["LinkedHashSet"]
  SS --> TS["TreeSet"]
  Q --> PQ["PriorityQueue"]
  DQ --> AD["ArrayDeque"]
  M["Map (not a Collection)"] --> HM["HashMap"]
  HM --> LHM["LinkedHashMap"]
  M --> TM["TreeMap"]
  M --> CHM["ConcurrentHashMap"]
  M --> EM["EnumMap"]
```

Remember: **`Map` is not a `Collection`**. It is a separate hierarchy.

## Choosing an implementation

| Need | Use | Why |
| --- | --- | --- |
| Default list | `ArrayList` | Contiguous array, O(1) index, cache-friendly |
| Queue / stack / BFS | `ArrayDeque` | Fast at both ends, no node allocation |
| Frequent insert/remove at an iterator position | `LinkedList` (rarely) | O(1) splice, but O(n) to reach |
| Unique elements, fast lookup | `HashSet` | Backed by `HashMap` |
| Unique + insertion order | `LinkedHashSet` | HashSet + linked list |
| Unique + sorted / range queries | `TreeSet` | Red-black tree, O(log n) |
| Key to value lookup | `HashMap` | O(1) average |
| Key to value + insertion or access order (LRU) | `LinkedHashMap` | `accessOrder=true` |
| Sorted keys, floor/ceiling | `TreeMap` | Red-black tree |
| Enum keys | `EnumMap` | Array indexed by ordinal: fastest |
| Priority / top-K | `PriorityQueue` | Binary heap |
| Thread-safe map / list / queue | `ConcurrentHashMap`, `CopyOnWriteArrayList`, `BlockingQueue` | See concurrent collections |
| Identity instead of `equals` | `IdentityHashMap` | Compares keys with `==` |

## Complexity cheat sheet (average)

| | get / contains | add | remove | Notes |
| --- | --- | --- | --- | --- |
| ArrayList | O(1) index, O(n) search | O(1) amortised end | O(n) | Shifts elements |
| LinkedList | O(n) | O(1) ends | O(1) at node | Cache-unfriendly |
| HashSet / HashMap | O(1) | O(1) | O(1) | Worst O(log n) with trees |
| TreeSet / TreeMap | O(log n) | O(log n) | O(log n) | Sorted |
| ArrayDeque | O(n) search | O(1) ends | O(1) ends | |
| PriorityQueue | O(n) search | O(log n) | O(log n) poll | `peek` O(1) |

## Views versus copies, and immutability

- **`Arrays.asList(arr)`**: a fixed-size **view** of the array. `set` writes through to the array; `add`/`remove` throw `UnsupportedOperationException`.
- **`List.of(...)`, `Set.of`, `Map.of`** (Java 9): truly **immutable**, reject `null`, and `Set.of`/`Map.of` throw on duplicates. **`List.copyOf`** makes an immutable snapshot copy.
- **`Collections.unmodifiableList(x)`**: a read-only **view**: later changes to `x` show through. It is not a copy.
- **`list.subList(a, b)`**: a **view** of part of the parent; clearing it edits the parent, and structurally modifying the parent afterwards invalidates it.
- `Stream.toList()` (Java 16) is unmodifiable; `Collectors.toList()` makes no guarantee.

## Code you can run: the classic traps

```java title="CollectionTraps.java" run
import java.util.*;

public class CollectionTraps {
    public static void main(String[] args) {
        List<Integer> list = new ArrayList<>(List.of(10, 20, 30, 1));
        list.remove(1);                                        // remove(int index) -> removes 20
        list.remove(Integer.valueOf(1));                       // remove(Object)    -> removes the value 1
        System.out.println("remove(int) vs remove(Object): " + list);

        Integer[] arr = {1, 2, 3};
        List<Integer> view = Arrays.asList(arr);               // fixed-size VIEW of the array
        view.set(0, 99);
        System.out.println("Arrays.asList writes through: " + Arrays.toString(arr));
        try { view.add(4); } catch (UnsupportedOperationException e) { System.out.println("Arrays.asList add -> UnsupportedOperationException"); }

        try { List.of(1, 2).add(3); } catch (UnsupportedOperationException e) { System.out.println("List.of is immutable"); }
        try { List.of(1, null); } catch (NullPointerException e) { System.out.println("List.of rejects null"); }

        List<Integer> parent = new ArrayList<>(List.of(1, 2, 3, 4, 5));
        parent.subList(0, 2).clear();                          // subList is a VIEW: clearing it edits the parent
        System.out.println("subList view cleared parent: " + parent);

        List<String> source = new ArrayList<>(List.of("a"));
        List<String> unmodifiable = Collections.unmodifiableList(source);
        source.add("b");
        System.out.println("unmodifiableList is a view, sees later changes: " + unmodifiable);
        System.out.println("List.copyOf is a snapshot: " + List.copyOf(source) + " (independent of later changes)");

        PriorityQueue<Integer> pq = new PriorityQueue<>(List.of(5, 1, 4, 2, 3));
        System.out.println("PriorityQueue toString (heap order, NOT sorted): " + pq);
        StringBuilder polled = new StringBuilder();
        while (!pq.isEmpty()) polled.append(pq.poll()).append(' ');
        System.out.println("PriorityQueue poll order: " + polled.toString().trim());

        Map<String, Integer> hm = new HashMap<>();
        hm.put(null, 1);
        System.out.println("HashMap allows a null key: " + hm);
        try { new TreeMap<String, Integer>().put(null, 1); } catch (NullPointerException e) { System.out.println("TreeMap rejects a null key"); }

        LinkedHashMap<String, Integer> lru = new LinkedHashMap<>(16, 0.75f, true);
        lru.put("a", 1); lru.put("b", 2); lru.put("c", 3);
        lru.get("a");                                          // access moves 'a' to the end
        System.out.println("LinkedHashMap access order: " + lru.keySet());
    }
}
```

```output
remove(int) vs remove(Object): [10, 30]
Arrays.asList writes through: [99, 2, 3]
Arrays.asList add -> UnsupportedOperationException
List.of is immutable
List.of rejects null
subList view cleared parent: [3, 4, 5]
unmodifiableList is a view, sees later changes: [a, b]
List.copyOf is a snapshot: [a, b] (independent of later changes)
PriorityQueue toString (heap order, NOT sorted): [1, 2, 4, 5, 3]
PriorityQueue poll order: 1 2 3 4 5
HashMap allows a null key: {null=1}
TreeMap rejects a null key
LinkedHashMap access order: [b, c, a]
```

Take each line as one interview question: `list.remove(1)` vs `remove(Integer.valueOf(1))` (index vs object overload), `Arrays.asList` write-through, views vs snapshots, the **heap order of `PriorityQueue.toString()`** (not sorted; only `poll` is sorted), null keys in `HashMap` vs `TreeMap`, and access-ordered `LinkedHashMap`.

## Ordering, sorting and equality

- `Comparable` (natural order, `compareTo`) vs `Comparator` (external). `Collections.sort` / `List.sort` use **TimSort**: stable, O(n log n), and fast on partly sorted data. Primitive arrays use dual-pivot quicksort (not stable, irrelevant for primitives).
- A `compareTo` inconsistent with `equals` makes `TreeSet` and `HashSet` disagree (the `BigDecimal` example).
- **Fail-fast** iterators throw `ConcurrentModificationException`; use `Iterator.remove` or `removeIf`.
- `hashCode`/`equals` contract matters for every hash-based collection.

## Interview questions

````qa
Q: Explain the Java Collections Framework hierarchy.
A: `Iterable` is the root of `Collection`, which has `List` (ordered, indexed, duplicates), `Set` (unique) and `Queue`/`Deque` (ordering for processing). `Map` is a separate hierarchy of key-value pairs. Implementations differ by data structure: array (ArrayList, ArrayDeque), linked nodes (LinkedList), hash table (HashSet, HashMap), tree (TreeSet, TreeMap) and heap (PriorityQueue).

Q: ArrayList vs LinkedList vs ArrayDeque?
A: ArrayList for random access and append; LinkedList only for iterator-based insertion or removal and it carries memory and cache costs; ArrayDeque as the default queue or stack, faster than LinkedList for end operations.

Q: HashMap vs LinkedHashMap vs TreeMap?
A: HashMap is unordered with O(1) average operations. LinkedHashMap keeps insertion or access order using a linked list through the entries, enabling LRU caches. TreeMap keeps keys sorted in a red-black tree with O(log n) operations and navigation methods like floorKey.

Q: HashSet vs LinkedHashSet vs TreeSet?
A: HashSet: no order, O(1). LinkedHashSet: insertion order. TreeSet: sorted order, O(log n), uses compareTo or a Comparator rather than equals.

Q: What does `list.remove(1)` do on a `List<Integer>`?
A: It calls `remove(int index)` and removes the element at index 1, not the value 1. To remove the value, use `remove(Integer.valueOf(1))`.

Q: Arrays.asList vs List.of?
A: `Arrays.asList` returns a fixed-size list backed by the array, allowing `set` but not add or remove, and allowing nulls. `List.of` returns an immutable list that rejects nulls and every modification.

Q: unmodifiableList vs List.copyOf?
A: `Collections.unmodifiableList` is a read-only view of the original, so it reflects later changes to it. `List.copyOf` returns an immutable independent copy.

Q: How does PriorityQueue order elements?
A: It is a binary min-heap (or per a Comparator): `poll` returns the smallest element, but iteration and `toString` show the internal array order, which is only partially sorted.

Q: Iterator vs ListIterator?
A: Iterator moves forward and can remove. ListIterator is for lists, moves both ways, can add and set elements and reports indexes.

Q: Which collection would you use for an LRU cache, a leaderboard, a task scheduler and a unique-visitors counter?
A: LRU: LinkedHashMap with access order and removeEldestEntry. Leaderboard: TreeMap or a sorted structure (or a PriorityQueue for top-K). Scheduler: PriorityQueue or DelayQueue. Unique visitors: HashSet.

Q: What is the difference between Comparable and Comparator?
A: Comparable defines the class's single natural order via compareTo. Comparator is an external, composable ordering supplied per use, so a class can be sorted in many ways.

Q: What is the difference between fail-fast and fail-safe iterators?
A: Fail-fast iterators detect structural modification through modCount and throw ConcurrentModificationException. Snapshot or weakly consistent iterators in concurrent collections do not throw.
````

## Knowledge check

````quiz
Q: What does this print: `List<Integer> l = new ArrayList<>(List.of(5, 6, 7)); l.remove(1); System.out.println(l);`
- [6, 7]
+ [5, 7]
- [5, 6]
- It throws an exception
E: `remove(int)` removes the element at index 1, which is 6.

Q: `Collections.unmodifiableList(source)` and then `source.add("x")`. The unmodifiable list:
+ Shows the new element, because it is a view
- Stays unchanged, because it is a copy
- Throws an exception
- Becomes empty
E: Use `List.copyOf` for an independent snapshot.

Q: Which is the best collection for a FIFO queue in single-threaded code?
- LinkedList
- Vector
+ ArrayDeque
- ArrayList
E: ArrayDeque is the fastest general-purpose queue or stack.
````

## Quick revision

- `Map` is not a `Collection`. Defaults: `ArrayList`, `HashMap`, `HashSet`, `ArrayDeque`.
- Views (`asList`, `unmodifiableList`, `subList`) vs copies (`List.copyOf`, `new ArrayList<>(x)`); `List.of` is immutable and null-hostile.
- `PriorityQueue.toString()` is heap order; `poll` is sorted.
- Sorted structures use the comparator, not `equals`. TimSort is stable.
- **Trap:** `list.remove(1)` removes by index on a `List<Integer>`.
