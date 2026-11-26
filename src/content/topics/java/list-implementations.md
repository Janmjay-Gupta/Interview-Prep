---
id: list-implementations
title: ArrayList, LinkedList, Deque and sorted collections
subject: java
group: collections
order: 4
level: Core
frequency: high
tags: arraylist, linkedlist, deque, abstractlist, abstractsequentiallist, treemap, treeset, comparable, comparator, priorityqueue
summary: Why LinkedList is doubly linked and implements Deque, why ArrayList and LinkedList extend different skeletal classes, plus TreeMap, TreeSet, PriorityQueue and Comparable vs Comparator.
---

## What they are and why the choice matters

Both `ArrayList` and `LinkedList` implement `List`, but they have opposite cost profiles. Most "which one?" interview answers come down to **memory layout**: an array is contiguous (fast, cache-friendly), a linked list is scattered nodes (cheap to splice, expensive to reach).

## Internal working

**ArrayList** wraps an `Object[] elementData` and a `size`.

- The default constructor starts with an empty shared array; the first `add` allocates **capacity 10**.
- When full it grows to `old + (old >> 1)`, about **1.5x**, by copying with `Arrays.copyOf`. `add` at the end is **amortized O(1)**.
- `add(i, x)` and `remove(i)` shift elements with `System.arraycopy`: O(n) but very fast in practice.
- `get(i)` is O(1) array indexing. It implements the marker interface `RandomAccess`.

**LinkedList** holds `first` and `last` references to `Node { item, next, prev }`.

- It is **doubly linked**, so the list can be walked from either end, removal of a known node needs no scan for its predecessor, and both ends give O(1) insert/remove. That is exactly the contract of `Deque`, which is why `LinkedList implements List, Deque`.
- `get(i)` walks from whichever end is nearer: still **O(n)**.
- Each element costs a node object (header + three references), several times the memory of an array slot, and nodes are scattered in memory so iteration is cache-unfriendly.

```mermaid
classDiagram
  class AbstractCollection
  class AbstractList
  class AbstractSequentialList
  class ArrayList
  class LinkedList
  class Deque
  AbstractCollection <|-- AbstractList
  AbstractList <|-- AbstractSequentialList
  AbstractList <|-- ArrayList
  AbstractSequentialList <|-- LinkedList
  Deque <|.. LinkedList
```

### Why two different skeletal classes?

`AbstractList` implements the list in terms of **random access** (`get(int)`, `set`, `add(int, E)`), which suits an array. `AbstractSequentialList` implements the indexed operations on top of a **`ListIterator`** (walk to position, then act), which suits a linked structure where only sequential access is cheap. Subclasses implement only what their storage does naturally, so each skeletal class matches how the data is actually reached.

> [!TRAP]
> `for (int i = 0; i < list.size(); i++) list.get(i)` on a `LinkedList` is **O(n²)**. Use the enhanced for loop or an iterator, or use `ArrayList`.

## Complexity cheat sheet

| Operation | ArrayList | LinkedList | ArrayDeque | TreeMap / TreeSet | HashMap / HashSet |
| --- | --- | --- | --- | --- | --- |
| Get by index | O(1) | O(n) | n/a | n/a | n/a |
| Add at end | O(1) amortized | O(1) | O(1) | O(log n) | O(1) average |
| Insert in middle (by index) | O(n) | O(n) to reach, O(1) to splice | n/a | n/a | n/a |
| Contains / lookup | O(n) | O(n) | O(n) | O(log n) | O(1) average |
| Sorted iteration | no | no | no | yes | no |

In practice `ArrayList` beats `LinkedList` for nearly everything because of cache locality and lower memory use. For a **queue or stack**, prefer `ArrayDeque` (no node allocation, faster than both `LinkedList` and the legacy `Stack`).

## Sorted collections: TreeMap, TreeSet, PriorityQueue

- **TreeMap** is a **red-black tree**: O(log n) for put/get/remove, keys sorted by `Comparable` or a `Comparator`, and navigation methods (`floorKey`, `ceilingKey`, `headMap`, `subMap`). **TreeSet** is backed by a TreeMap. Neither allows `null` with natural ordering.
- **PriorityQueue** is a binary min-heap in an array: `offer`/`poll` are O(log n), `peek` is O(1). Iteration order is **not** sorted.
- **HashSet** is backed by a HashMap (keys with a dummy value).

### Comparable vs Comparator

- `Comparable<T>`: the class's **natural order**, one per class (`compareTo`).
- `Comparator<T>`: an **external**, pluggable order, as many as you like. It is a functional interface, so it composes: `Comparator.comparing(Employee::dept).thenComparing(Employee::salary, Comparator.reverseOrder())`.
- **Consistency with equals:** `TreeSet`/`TreeMap` use the comparator, **not** `equals`, to decide whether two elements are the same. If `compare(a,b) == 0` but `!a.equals(b)`, the tree treats them as duplicates.

```java title="ListAndTreeDemo.java" run
import java.math.BigDecimal;
import java.util.*;

public class ListAndTreeDemo {
    record Emp(String dept, String name, int salary) {}

    public static void main(String[] args) {
        // BigDecimal: equals() compares scale, compareTo() does not
        Set<BigDecimal> hash = new HashSet<>(List.of(new BigDecimal("1.0"), new BigDecimal("1.00")));
        Set<BigDecimal> tree = new TreeSet<>(List.of(new BigDecimal("1.0"), new BigDecimal("1.00")));
        System.out.println("HashSet size " + hash.size() + ", TreeSet size " + tree.size());

        // LinkedList used as a Deque
        Deque<Integer> dq = new LinkedList<>();
        dq.addFirst(2); dq.addFirst(1); dq.addLast(3);
        System.out.println(dq + " first=" + dq.peekFirst() + " last=" + dq.pollLast());

        // Chained comparators
        List<Emp> emps = new ArrayList<>(List.of(new Emp("IT", "Asha", 90), new Emp("HR", "Ravi", 70), new Emp("IT", "Meera", 120)));
        emps.sort(Comparator.comparing(Emp::dept).thenComparing(Emp::salary, Comparator.reverseOrder()));
        emps.forEach(e -> System.out.print(e.name() + " "));
        System.out.println();

        // TreeMap navigation
        TreeMap<Integer, String> tm = new TreeMap<>(Map.of(10, "a", 20, "b", 30, "c"));
        System.out.println(tm.floorKey(25) + " " + tm.ceilingKey(25) + " " + tm.headMap(20));
    }
}
```

```output
HashSet size 2, TreeSet size 1
[1, 2, 3] first=1 last=3
Ravi Meera Asha 
20 30 {10=a}
```

## Real-world usage

- Default to `ArrayList`; pre-size with `new ArrayList<>(n)` when you know `n`.
- Queues, stacks, BFS frontier, sliding window: `ArrayDeque`.
- Top-K and scheduling by priority: `PriorityQueue` (bounded heap of size K gives O(n log K)).
- Leaderboards, range queries, "nearest key": `TreeMap`.
- LRU cache: `LinkedHashMap` with access order and `removeEldestEntry`.

## Interview questions

````qa
Q: Why is LinkedList in Java a doubly linked list?
A: Both-end access is the point of the Deque contract. With `prev` pointers, `addLast`, `removeLast` and removing via an iterator are O(1), and the list can be traversed backwards through `ListIterator`. A singly linked list would need an O(n) scan to find the predecessor of the tail.

Q: Why does LinkedList implement Deque?
A: Because the doubly linked structure naturally supports O(1) insertion and removal at both ends, so it satisfies the `Deque` (and `Queue`) operations. It lets one class serve as list, queue and stack.

Q: Why does ArrayList extend AbstractList but LinkedList extends AbstractSequentialList?
A: `AbstractList` builds everything on random access (`get(i)`, `set`, `add(i, e)`), which an array provides in O(1). `AbstractSequentialList` builds indexed operations on a `ListIterator`, which is the efficient primitive for linked storage. Each class inherits the skeleton that matches its access cost, and ArrayList also marks itself `RandomAccess`.

Q: ArrayList vs LinkedList: which is faster?
A: ArrayList for almost everything: O(1) index, amortized O(1) append, compact and cache-friendly. LinkedList only wins when you repeatedly insert or remove at an iterator position or at both ends, and even then `ArrayDeque` usually wins for end operations.

Q: How does ArrayList grow?
A: The first add allocates 10 slots. When full it allocates `old + old/2` (1.5x) and copies with `Arrays.copyOf`. Growth is amortized O(1) per add. Pre-size with the constructor or `ensureCapacity` to avoid repeated copies.

Q: Comparable vs Comparator?
A: Comparable defines a class's single natural ordering via `compareTo`. Comparator defines an external ordering via `compare` and can be supplied per call, composed with `thenComparing`, reversed or null-safe. Use Comparable for the obvious default and Comparator for alternatives.

Q: Why does a TreeSet<BigDecimal> treat 1.0 and 1.00 as one element while HashSet keeps two?
A: `compareTo` ignores scale and returns 0, so TreeSet considers them duplicates. `equals` compares scale, so HashSet treats them as different. Sorted collections must have an ordering consistent with `equals` or behave surprisingly.

Q: What is the time complexity of TreeMap operations and what is it built on?
A: O(log n) for get, put, remove, floor and ceiling, because it is a self-balancing red-black tree. It keeps keys sorted.

Q: How does PriorityQueue work? Is iteration sorted?
A: It is a binary min-heap stored in an array. `offer` sifts up and `poll` sifts down in O(log n); `peek` is O(1). Iteration order follows the array layout, not sorted order.

Q: How would you build an LRU cache?
A: Use `LinkedHashMap` with `accessOrder = true` and override `removeEldestEntry` to return `size() > capacity`. Each `get` moves the entry to the end, so the eldest entry is the least recently used. Add synchronization if shared. The manual version is a HashMap plus a doubly linked list.
````

## Knowledge check

````quiz
Q: What is the time complexity of `list.get(i)` on a `LinkedList`?
- O(1)
- O(log n)
+ O(n)
- O(n²)
E: It walks from the nearer end of the list.

Q: Which is the best choice for a FIFO queue in single-threaded code?
- `LinkedList`
- `Stack`
+ `ArrayDeque`
- `Vector`
E: `ArrayDeque` has no per-element node allocation and is faster than `LinkedList`; `Stack` and `Vector` are legacy synchronized classes.

Q: What does this print: a `TreeSet<BigDecimal>` and a `HashSet<BigDecimal>` each holding `new BigDecimal("2.0")` and `new BigDecimal("2.00")`?
+ TreeSet size 1, HashSet size 2
- Both size 1
- Both size 2
- TreeSet size 2, HashSet size 1
E: `compareTo` returns 0 for equal numeric value regardless of scale, while `equals` compares scale too.
````

## Quick revision

- ArrayList: array, 10 then 1.5x growth, O(1) index. LinkedList: doubly linked, O(n) index, implements Deque.
- `AbstractList` is random-access oriented; `AbstractSequentialList` is iterator oriented.
- Prefer `ArrayDeque` for stacks and queues. TreeMap = red-black tree, O(log n). PriorityQueue = heap.
- Sorted collections use the comparator, not `equals`.
- **Trap:** indexed loop over a LinkedList is O(n²).
