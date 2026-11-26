---
id: hashmap-internals
title: HashMap internals
subject: java
group: collections
order: 2
level: Core
frequency: high
tags: hashmap, hashing, collision, resize, load factor, treeify, red-black tree, bucket
summary: How put and get really work: hash spreading, buckets, resize, treeification, and exactly how HashMap breaks when keys are mutable or threads share it.
---

## What it is and why it exists

A `HashMap<K,V>` stores key-value pairs and answers `get(key)` in **O(1) on average**. A plain array gives O(1) access only by integer index; a list needs O(n) search. HashMap bridges them: it converts any key into an array index with a **hash function**, so the key itself tells you where to look.

Use it whenever you need fast lookup by identity: caches, frequency counts, indexing records by id, de-duplication. It is not ordered (use `LinkedHashMap` or `TreeMap`) and it is not thread-safe (use `ConcurrentHashMap`).

## Fundamentals: the vocabulary

- **Bucket**: one slot of the internal array (`Node<K,V>[] table`).
- **Hash code**: the `int` from `key.hashCode()`.
- **Collision**: two different keys that land in the same bucket. This is normal, not an error.
- **Capacity**: length of the table. Always a **power of two** (default 16).
- **Load factor**: how full the table may get before it grows (default `0.75`). Threshold = capacity × load factor (12 for 16).

The contract that makes it work: if `a.equals(b)` then `a.hashCode() == b.hashCode()`. The reverse is not required, because two different keys may share a hash code.

## Internal working: put() step by step

```mermaid
flowchart TD
  A["put(key, value)"] --> B["h = key.hashCode()<br/>hash = h XOR (h >>> 16)"]
  B --> C{"table allocated?"}
  C -- "no" --> D["resize(): allocate 16 buckets"]
  C -- "yes" --> E["index = (n - 1) AND hash"]
  D --> E
  E --> F{"bucket empty?"}
  F -- "yes" --> G["place new Node"]
  F -- "no" --> H{"first node matches?<br/>same hash AND (== or equals)"}
  H -- "yes" --> I["replace value"]
  H -- "no" --> J{"bin is a tree?"}
  J -- "yes" --> K["red-black tree insert"]
  J -- "no" --> L["walk list, append at tail,<br/>replace if a node matches"]
  L --> M{"list already had 8+ nodes?"}
  M -- "yes" --> N["treeifyBin: resize if n < 64, else tree"]
  G --> O{"++size > threshold?"}
  K --> O
  N --> O
  M -- "no" --> O
  O -- "yes" --> P["resize(): double the table"]
```

Three details interviewers love:

1. **Hash spreading.** `hash = h ^ (h >>> 16)` mixes the high 16 bits into the low 16. The index uses only the *low* bits (`(n - 1) & hash`), so without spreading, keys that differ only in high bits would all collide in small tables.
2. **`& (n - 1)` instead of `%`.** When `n` is a power of two, `hash & (n - 1)` equals `hash mod n` but is a single CPU instruction and never negative. That is *why* capacity must be a power of two. Passing `new HashMap<>(10)` rounds up to 16.
3. **Lazy allocation.** The table is created on the first `put`, not in the constructor. A `null` key hashes to 0, so it lives in bucket 0.

> [!WHY]
> `get()` runs the same path: compute hash, pick the bucket, compare the first node by hash and then `equals`, then walk the chain or tree. If your `equals` is wrong the lookup silently misses, which is why the equals/hashCode contract matters so much.

## Interactive: watch buckets fill

Put the keys `Aa` and `BB`. Both have `hashCode() == 2112`, so they collide into the same bucket while remaining separate entries. Keep adding keys and watch the table double when size passes the threshold.

```widget
hashmap
```

## Resize: how growth works without rehashing everything

When `size > threshold`, the capacity doubles. Because capacity is a power of two, each node either **stays at index `j`** or **moves to `j + oldCapacity`**, decided by a single bit: `(hash & oldCap) == 0`. Java 8 splits each bucket into a "lo" list and a "hi" list in one pass and preserves their relative order.

> [!NOTE]
> Java 7 inserted new nodes at the **head** of a bucket and reversed chains during resize. Under concurrent resizing this could create a cycle and make `get()` spin at 100% CPU forever. Java 8 appends at the tail and preserves order, which removes the infinite loop. It does **not** make HashMap thread-safe.

## Treeification: protection against bad hash codes

If a single bucket gets very long, lookup degrades from O(1) to O(n). Java 8 converts a long chain into a **red-black tree** (O(log n)):

- A chain is treeified when a node is added to a bin that already holds **8 or more nodes** (`TREEIFY_THRESHOLD = 8`) **and the table has at least 64 buckets** (`MIN_TREEIFY_CAPACITY`). If the table is smaller, HashMap resizes instead.
- During a resize split, a tree bin that shrinks to **6 or fewer** nodes (`UNTREEIFY_THRESHOLD`) turns back into a list.
- Tree nodes are ordered by `compareTo` when the key is `Comparable`; otherwise by identity hash as a tie-breaker, so lookups may need to scan both subtrees.

This is a safety net for adversarial or poorly written `hashCode()` implementations, not a design goal. A healthy map almost never has bins this long.

## Code you can run

```java title="HashCollisionDemo.java" run
import java.util.HashMap;
import java.util.Map;

public class HashCollisionDemo {
    static class MutableKey {
        int id;
        MutableKey(int id) { this.id = id; }
        @Override public boolean equals(Object o) { return o instanceof MutableKey k && k.id == id; }
        @Override public int hashCode() { return Integer.hashCode(id); }
    }

    public static void main(String[] args) {
        // 1. Different strings, same hash code: a collision, both still retrievable.
        System.out.println("Aa".hashCode() + " " + "BB".hashCode());
        Map<String, Integer> m = new HashMap<>();
        m.put("Aa", 1);
        m.put("BB", 2);
        System.out.println(m.get("Aa") + " " + m.get("BB") + " size=" + m.size());

        // 2. null key is allowed and hashes to 0.
        m.put(null, 99);
        System.out.println(m.get(null));

        // 3. Mutating a key after insertion: the entry becomes unreachable.
        MutableKey key = new MutableKey(1);
        Map<MutableKey, String> cache = new HashMap<>();
        cache.put(key, "value");
        key.id = 2;
        System.out.println(cache.get(key));                      // looks in bucket for hash 2
        System.out.println(cache.get(new MutableKey(1)));        // right bucket, but equals fails
        System.out.println("size=" + cache.size());              // still occupying memory
    }
}
```

```output
2112 2112
1 2 size=2
99
null
null
size=1
```

**What happened in part 3:** the entry was stored in the bucket for hash `1`. After `key.id = 2`, `get(key)` computes hash `2` and looks elsewhere. `get(new MutableKey(1))` reaches the right bucket, but the stored node's key now has `id == 2`, so `equals` returns false. The entry is stuck there: a memory leak.

## Real-world usage and sizing

- **Pre-size when you know the count.** To hold `N` entries without any resize, use capacity `N / 0.75 + 1`, or `HashMap.newHashMap(N)` on Java 19+. Resizing a large map allocates a new table and touches every node.
- **Use immutable keys:** `String`, `Integer`, `UUID`, records. Records give you correct `equals` and `hashCode` for free.
- **Frequency maps:** `map.merge(word, 1, Integer::sum)` is cleaner and faster than `containsKey` + `get` + `put`.
- **Never share a plain HashMap across threads.** Use `ConcurrentHashMap`, or confine the map to one thread.

> [!WARNING]
> Iteration order of a HashMap is an implementation detail and can change between JVM versions and after a resize. Never write code or tests that depend on it.

## Interview questions

````qa
Q: Explain how HashMap works internally.
A: It is an array of buckets. `put` computes `hash = h ^ (h >>> 16)`, picks `index = (n - 1) & hash`, and stores a node there. If the bucket is occupied, it compares by hash and then `equals`: a match replaces the value, otherwise the node is appended to the chain (or inserted into a red-black tree if the bin is treeified). When `size` exceeds `capacity * 0.75` the table doubles and nodes are redistributed. `get` follows the same path.

Q: Why is the capacity always a power of two?
A: So `hash & (n - 1)` can replace the slower, possibly negative `hash % n`. With a power-of-two capacity, `n - 1` is a mask of all ones in the low bits, so the AND keeps exactly the low log2(n) bits. It also makes resize cheap: each node either stays at `j` or moves to `j + oldCap`, decided by one bit.

Q: What is the purpose of `h ^ (h >>> 16)`?
A: The index uses only the low bits of the hash. Hash codes that differ only in their high bits (common for floats or sequential multiples of large powers of two) would collide in small tables. XOR-ing the high 16 bits into the low 16 spreads that entropy cheaply.

Q: How are collisions handled? What changed in Java 8?
A: Separate chaining: colliding nodes form a linked list in the bucket. Since Java 8, a bin with 8+ nodes in a table of at least 64 buckets is converted to a red-black tree, which bounds worst-case lookup at O(log n) instead of O(n). New nodes are appended at the tail (Java 7 inserted at the head).

Q: What happens if two keys have the same hashCode but are not equal?
A: They go to the same bucket and coexist as separate nodes. `get` compares hashes first, then `==`/`equals`, so it still returns the right value. Performance degrades only if many keys collide.

Q: What if you override `equals` but not `hashCode`?
A: Two logically equal objects usually get different identity-based hash codes, so they land in different buckets. `map.get(new Key(1))` will miss an entry stored under another `Key(1)`, and a `HashSet` will contain "duplicates". This breaks the contract.

Q: Why should map keys be immutable?
A: If a field used in `hashCode` changes after insertion, the entry sits in the bucket for the old hash. Lookups compute the new hash and miss it, and the entry cannot be found or removed, so it leaks.

Q: Is HashMap thread-safe? What exactly goes wrong with concurrent writes?
A: No. Concurrent `put`s can overwrite each other (lost updates), corrupt `size`, or make a reader miss entries because of unsafe publication. In Java 7, concurrent resize could build a cyclic chain and make `get` loop forever. Use `ConcurrentHashMap`; `Collections.synchronizedMap` is correct but takes one global lock.

Q: What is the load factor and why 0.75?
A: It is the fill ratio at which the table grows. 0.75 is a compromise: a lower value wastes memory, a higher one increases collisions and lookup cost. For a table with random hashes, 0.75 keeps the expected chain length low while using about three quarters of the buckets.

Q: How do you create a HashMap that never resizes for 1000 entries?
A: Capacity must satisfy `1000 <= capacity * 0.75`, so use `new HashMap<>((int) (1000 / 0.75f) + 1)` (it rounds up to 2048), or `HashMap.newHashMap(1000)` on Java 19+.

Q: HashMap vs Hashtable vs ConcurrentHashMap vs LinkedHashMap vs TreeMap?
A: HashMap: unsynchronized, allows one null key, no order. Hashtable: legacy, every method synchronized, no nulls. ConcurrentHashMap: fine-grained concurrency, no nulls. LinkedHashMap: HashMap plus a doubly linked list for insertion or access order (the basis of LRU caches). TreeMap: red-black tree, sorted, O(log n), no null keys with natural ordering.

Q: How does HashSet work?
A: It wraps a HashMap and stores each element as a key with a shared dummy value (`PRESENT`). `add` returns whether `put` found no previous mapping.
````

## Knowledge check

````quiz
Q: A HashMap with the default constructor has just been created. What is the table size right after `new HashMap<>()`?
- 16
+ Not allocated yet; the table is created lazily on the first put
- 0 buckets, and it grows by 1 per put
- 12
E: The constructor only sets the load factor. The 16-bucket table is allocated by `resize()` during the first `put`.

Q: Which expression picks the bucket index in `HashMap`?
- `hash % n`
+ `(n - 1) & hash`
- `hash / n`
- `hash >>> 16`
E: With `n` a power of two, `(n - 1) & hash` is equivalent to a modulo but faster and never negative.

Q: When is a bucket's linked list converted to a red-black tree?
- As soon as two nodes share a bucket
+ When a bin already has 8 or more nodes and the table has at least 64 buckets; with a smaller table it resizes instead
- Only when the load factor is exceeded
- Never, trees are only used in TreeMap
E: `TREEIFY_THRESHOLD = 8` and `MIN_TREEIFY_CAPACITY = 64`.

Q: What does this print?

```java
Set<Point> set = new HashSet<>();
set.add(new Point(1, 2));
System.out.println(set.contains(new Point(1, 2)));
```

where `Point` is a class that overrides `equals` but **not** `hashCode`.
- always true
+ almost certainly false
- throws an exception
- compile error
E: The two points have different identity hash codes, so they usually map to different buckets and `equals` is never consulted.
````

## Quick revision

- Index = `(n - 1) & (h ^ (h >>> 16))`. Capacity is a power of two; default 16, load factor 0.75, threshold 12.
- Collisions chain in the bucket. Java 8: treeify at 8+ nodes **and** table >= 64; untreeify at 6.
- Resize doubles; each node stays at `j` or moves to `j + oldCap` (one bit decides).
- Equal objects must have equal hash codes; keys must be immutable.
- Not thread-safe: lost updates, corrupted size, Java 7 infinite loop on resize.
- **Trap:** "HashMap is O(1)" is average-case. Say "O(1) average, O(log n) worst case since Java 8 for comparable keys".
