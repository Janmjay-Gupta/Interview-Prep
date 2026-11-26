---
id: equals-hashcode
title: equals() and hashCode() contract
subject: java
group: collections
order: 1
level: Core
frequency: high
tags: equals, hashcode, contract, hashset, immutable keys, records
summary: The contract every hash-based collection depends on, how it is silently broken, and how to write correct implementations for classes, records and JPA entities.
---

## What it is and why it exists

`equals()` defines **logical equality** ("same value"), while `==` tests **identity** ("same object in memory"). `hashCode()` is a cheap integer summary of an object, used by `HashMap`, `HashSet` and friends to decide which bucket to search. The two methods are a pair: hash-based collections first use `hashCode` to narrow the search, then `equals` to confirm.

## The contract

From the `Object` Javadoc:

1. **equals** must be reflexive (`x.equals(x)`), symmetric (`x.equals(y)` iff `y.equals(x)`), transitive, consistent (same answer if nothing changed) and `x.equals(null)` is false.
2. If `a.equals(b)` then `a.hashCode() == b.hashCode()`.
3. `hashCode` must return the same value during one execution as long as the fields used by `equals` do not change.
4. Unequal objects **may** share a hash code (a collision), but fewer collisions means faster maps.

Rule 2 is the one people break. The reverse is not required: equal hash codes do not imply equal objects.

## Internal working: what a hash collection does with the pair

```mermaid
sequenceDiagram
  participant C as Caller
  participant M as HashMap
  participant K as Key object
  C->>M: get(key)
  M->>K: hashCode()
  K-->>M: h
  Note over M: bucket = (n-1) AND spread(h)
  loop each node in bucket
    M->>M: stored.hash == h ?
    M->>K: equals(stored.key) only if hashes match
  end
  M-->>C: value or null
```

If `hashCode` is inconsistent with `equals`, the lookup goes to the wrong bucket and `equals` is never even called. That is why the failure is silent: no exception, just a missing value.

## Code you can run

```java title="ContractDemo.java" run
import java.util.HashSet;
import java.util.Set;

public class ContractDemo {
    static class Bad {                       // equals only: contract broken
        final int id;
        Bad(int id) { this.id = id; }
        @Override public boolean equals(Object o) { return o instanceof Bad b && b.id == id; }
    }

    static class Good {                      // equals and hashCode agree
        final int id;
        Good(int id) { this.id = id; }
        @Override public boolean equals(Object o) { return o instanceof Good g && g.id == id; }
        @Override public int hashCode() { return Integer.hashCode(id); }
    }

    record Money(String currency, long cents) {}   // records generate both correctly

    public static void main(String[] args) {
        Set<Bad> bad = new HashSet<>();
        bad.add(new Bad(1));
        bad.add(new Bad(1));
        System.out.println("bad set size: " + bad.size());

        Set<Good> good = new HashSet<>();
        good.add(new Good(1));
        good.add(new Good(1));
        System.out.println("good set size: " + good.size());

        Money a = new Money("INR", 100), b = new Money("INR", 100);
        System.out.println(a.equals(b) + " " + (a.hashCode() == b.hashCode()));
        System.out.println(a == b);
    }
}
```

```output
bad set size: 2
good set size: 1
true true
false
```

## Writing them correctly

- Use the **same fields** in both methods, and prefer immutable fields.
- `Objects.equals(a, b)` handles nulls; `Objects.hash(f1, f2)` is fine for most code (it boxes and allocates a varargs array, so avoid it in hot paths).
- Compare `double`/`float` with `Double.compare`, and arrays with `Arrays.equals` / `Arrays.hashCode`.
- **`instanceof` vs `getClass()`:** `instanceof` keeps symmetry across a class hierarchy only if subclasses do not add state that participates in equality. If a subclass adds a field and extends `equals`, symmetry and transitivity break. Make the class `final`, use composition, or use `getClass() ==` when subclasses must never equal parents.
- **Records:** compiler-generated, component-based. The simplest correct choice for value objects and map keys.
- **JPA entities:** a generated id is `null` until persisted, so an id-based `hashCode` changes at save time and breaks `HashSet` membership. Use a stable business key, or a constant `hashCode` with an id-based `equals` that treats a `null` id as "not equal".

> [!TRAP]
> Why does `String.hashCode()` use 31? It is an odd prime, so multiplication spreads bits well without losing information, and `31 * h` can be computed as `(h << 5) - h`. It is a historical optimisation, not magic.

## Real-world failure modes

- **Duplicates in a `Set` or missing cache hits** after someone added `equals` without `hashCode`.
- **"Lost" entries** after a key's field is mutated (see HashMap internals): the entry stays in the old bucket forever.
- **Hash-flooding:** many keys with the same hash degrade a bucket to O(n), or O(log n) once treeified.
- **Symmetry bugs** in inheritance hierarchies show up as `a.equals(b)` true but `b.equals(a)` false.

## Interview questions

````qa
Q: State the equals and hashCode contract.
A: Equal objects must have equal hash codes. `equals` must be reflexive, symmetric, transitive, consistent and false for `null`. `hashCode` must be stable while the equality fields are unchanged. Unequal objects may collide.

Q: Can two different objects have the same hashCode?
A: Yes. The hash is an `int`, so there are only about 4 billion values while the number of possible objects is unbounded (pigeonhole). `"Aa"` and `"BB"` both hash to 2112. Collisions only affect performance, because `equals` still separates them.

Q: What breaks if you override equals but not hashCode?
A: Equal objects have different identity-based hash codes, so they land in different buckets. `HashSet` stores duplicates and `HashMap.get` misses entries. No exception is thrown, which makes it a hard bug to spot.

Q: What happens if you override hashCode but not equals?
A: Equal-hash objects land in the same bucket but `equals` still uses identity, so they are treated as different keys. Lookups only succeed with the exact same instance.

Q: `==` versus `equals` for Strings?
A: `==` compares references. Literals are interned in the string pool, so `"a" == "a"` is true, but `new String("a") == "a"` is false, while `equals` compares content and is true.

Q: Why must keys be immutable?
A: A mutated key keeps its old bucket position, so lookups compute a different hash and miss it. The entry is unreachable but still referenced, which is a memory leak.

Q: How do you implement equals and hashCode for a JPA entity?
A: Avoid generated ids that are null before persist. Use an immutable business key when one exists. Otherwise use `equals` that compares ids only when both are non-null, plus a constant `getClass().hashCode()` so the hash does not change on save. Never include lazy associations.

Q: Why can `getClass()` vs `instanceof` matter in equals?
A: `instanceof` allows a subclass instance to equal a parent instance, which breaks symmetry if the subclass overrides `equals` with extra fields. `getClass()` forbids cross-class equality but violates substitutability for proxies (Hibernate) and anonymous subclasses.

Q: Does a good hashCode have to be unique?
A: No. It must be consistent with `equals` and well distributed. Uniqueness is impossible in general.
````

## Knowledge check

````quiz
Q: Which statement is true?
- Two objects with equal hash codes must be equal
+ Two equal objects must have equal hash codes
- Unequal objects must have different hash codes
- `hashCode` must change whenever an object is read
E: Equal objects need equal hash codes (the contract). The reverse is false: collisions exist.

Q: `Set<Key> s = new HashSet<>(); s.add(new Key(1)); s.contains(new Key(1));` where `Key` overrides only `equals`. The result is:
- Always true
+ Almost certainly false
- Throws `IllegalStateException`
- Compile error
E: Different identity hash codes send the lookup to a different bucket, so `equals` never runs.

Q: A key is mutated after being put into a HashMap and the mutation changes its hashCode. What happens on `map.get(key)`?
+ It usually returns null because the lookup uses the new hash
- It throws `ConcurrentModificationException`
- It rehashes the entry automatically
- It returns the value, because the reference is the same
E: HashMap never rehashes existing entries when a key changes.
````

## Quick revision

- Equal ⇒ same hash. Same hash does not imply equal.
- Same fields in both methods. Immutable keys. Use records for value objects.
- Silent failure: no exception, just duplicates or misses.
- JPA: do not base `hashCode` on a generated id that is null before persist.
- **Trap:** `a.hashCode() == b.hashCode()` does not prove `a.equals(b)`.
