---
id: java-references
title: Strong, soft, weak and phantom references
subject: java
group: jvm
order: 3
level: Advanced
frequency: high
tags: weak reference, soft reference, phantom reference, strong reference, weakhashmap, referencequeue, garbage collection, cache, memory leak, cleaner
summary: The four reference strengths and exactly when the garbage collector clears each, how WeakHashMap and caches use them, and the leaks they prevent.
---

## What it is and why it exists

The garbage collector frees objects that are **unreachable**. By default every ordinary reference is **strong**: as long as one strong path from a GC root exists, the object stays alive. Sometimes you want to hold an object **without forcing it to stay alive**: a cache that should shrink under memory pressure, or metadata attached to an object that should disappear with it. The `java.lang.ref` package gives you weaker reference types for that.

## The four strengths

| Type | Cleared when | Typical use |
| --- | --- | --- |
| **Strong** (`Object o = new Object()`) | Never while reachable | Normal code |
| **Soft** (`SoftReference<T>`) | Only when the JVM is **running low on memory** (before throwing OOM) | Memory-sensitive caches |
| **Weak** (`WeakReference<T>`) | At the **next GC** once no strong reference remains | Canonicalising maps, listeners, metadata keyed by object (`WeakHashMap`) |
| **Phantom** (`PhantomReference<T>`) | After the object is finalised/unreachable; `get()` always returns `null` | Cleanup actions after collection (`Cleaner`), tracking reclamation |

An object's **reachability** is the strongest path to it. If it is reachable only through weak references it is *weakly reachable* and collectable at the next GC.

```mermaid
flowchart LR
  ROOT["GC root<br/>(stack var, static)"] -- "strong" --> A["Object A"]
  W["WeakReference"] -. "weak" .-> A
  W2["WeakReference"] -. "weak" .-> B["Object B<br/>(no strong path)"]
  B -.-> GC["collected at next GC;<br/>weak ref.get() becomes null"]
```

## Code you can run

```java title="ReferencesDemo.java" run
import java.lang.ref.Reference;
import java.lang.ref.SoftReference;
import java.lang.ref.WeakReference;
import java.util.Map;
import java.util.WeakHashMap;

public class ReferencesDemo {
    static boolean gcUntilCleared(Reference<?> ref) {
        for (int i = 0; i < 20 && ref.get() != null; i++) {
            System.gc();                                    // only a hint, so we retry a few times
            try { Thread.sleep(20); } catch (InterruptedException ignored) { }
        }
        return ref.get() == null;
    }

    public static void main(String[] args) {
        Object strong = new Object();
        WeakReference<Object> weakToHeld = new WeakReference<>(strong);          // also strongly reachable via 'strong'
        WeakReference<Object> weakToGarbage = new WeakReference<>(new Object()); // only weakly reachable
        SoftReference<byte[]> soft = new SoftReference<>(new byte[1024]);

        System.out.println("weak ref to unreachable object cleared: " + gcUntilCleared(weakToGarbage));
        System.out.println("weak ref to strongly held object cleared: " + (weakToHeld.get() == null));
        System.out.println("soft ref still present (memory is plentiful): " + (soft.get() != null));

        Map<Object, String> cache = new WeakHashMap<>();
        Object heldKey = new Object();
        cache.put(heldKey, "kept");
        cache.put(new Object(), "temporary");                // key becomes garbage immediately
        for (int i = 0; i < 20 && cache.size() > 1; i++) {
            System.gc();
            try { Thread.sleep(20); } catch (InterruptedException ignored) { }
        }
        System.out.println("WeakHashMap entries after GC: " + cache.size());

        Reference.reachabilityFence(strong);                 // keep the JIT from treating these as dead earlier
        Reference.reachabilityFence(heldKey);
    }
}
```

```output
weak ref to unreachable object cleared: true
weak ref to strongly held object cleared: false
soft ref still present (memory is plentiful): true
WeakHashMap entries after GC: 1
```

Read the output: a weak reference to an object that is **also strongly held stays alive**; one to an otherwise-unreachable object is cleared; a soft reference survives while memory is plentiful; `WeakHashMap` dropped the entry whose key became garbage.

> [!NOTE]
> `System.gc()` is only a hint, which is why the demo retries. Never write production logic that depends on exactly when a weak reference clears.

## ReferenceQueue and cleanup

You can register a reference with a **`ReferenceQueue`**: when the GC clears the reference, it is enqueued, so you can run cleanup (close a native handle, remove a map entry). `WeakHashMap` does this to purge stale entries. For releasing resources prefer **try-with-resources**, or `java.lang.ref.Cleaner` as a safety net. `finalize()` is deprecated for removal: it is slow, unpredictable and can resurrect objects.

## WeakHashMap, caches and leaks

- **`WeakHashMap`** holds its **keys** weakly: when no one else references a key, the entry disappears. Good for per-object metadata. **Trap:** if the *value* strongly references the key, the key never becomes weakly reachable and the entry leaks.
- A soft-reference cache grows until memory pressure and then drops entries, which can make GC behaviour hard to predict. Prefer a bounded cache with explicit size and TTL (Caffeine), which also supports weak/soft keys and values if needed.
- Typical **leak** being prevented: listeners or caches registered with strong references to short-lived objects (see the OOM topic).
- **Weak keys compare by identity** in `WeakHashMap`? No: `WeakHashMap` uses `equals`/`hashCode` like `HashMap`, but holds the key weakly; `String` literals are interned and strongly held by the pool, so they are poor test keys.

## Interview questions

````qa
Q: What are strong, soft, weak and phantom references?
A: A strong reference keeps an object alive. A soft reference is cleared only when memory is low, suiting caches. A weak reference is cleared at the next garbage collection when no strong references remain, suiting metadata and canonical maps. A phantom reference always returns null from `get()` and is used with a ReferenceQueue to be notified after an object is reclaimed.

Q: When does the garbage collector clear a WeakReference?
A: When the referent is weakly reachable, meaning no strong or soft path reaches it, at the next GC cycle that examines it. The reference object itself remains and its `get()` returns null.

Q: How does WeakHashMap work and what is the catch?
A: It stores keys as weak references and removes entries whose keys have been collected, using a ReferenceQueue to purge them. The catch is that if a value strongly references its own key, the key can never be collected and the entry leaks, and interned strings or other strongly held keys never disappear.

Q: Soft vs weak references for a cache?
A: Soft references survive GCs until memory is tight, giving a memory-sensitive cache but unpredictable behaviour and GC pressure. Weak references are dropped as soon as nothing else uses the object, which suits maps keyed by objects but not general caches. A bounded cache library with explicit eviction is usually better than either.

Q: What is a PhantomReference for?
A: Tracking when an object has become unreachable so you can run post-mortem cleanup of related resources, without being able to resurrect the object (get() always returns null). `Cleaner` builds on this idea.

Q: How can a memory leak happen in Java?
A: By keeping objects reachable that are no longer needed: static collections, caches without eviction, listeners never removed, ThreadLocals in pools. Weak references or explicit eviction and unregistration prevent that.

Q: Why is finalize() discouraged?
A: It runs at an unpredictable time (or never), slows garbage collection, can resurrect the object and hides resource leaks. Use try-with-resources and Cleaner instead.
````

## Knowledge check

````quiz
Q: A `WeakReference` points to an object that is also held by a local variable still in use. After a GC, `ref.get()` is:
- null
+ The object (still strongly reachable)
- An exception
- Always null on the second GC
E: Weak references are cleared only when no strong path remains.

Q: Which reference type is designed for memory-sensitive caches?
- Weak
- Phantom
+ Soft
- Strong
E: Soft references are retained until the JVM is under memory pressure.

Q: Why can a `WeakHashMap` still leak?
+ A value strongly references its key, so the key never becomes weakly reachable
- It uses soft references
- Weak keys are never cleared
- It is not garbage collected
E: The entry keeps itself alive through the value.
````

## Quick revision

- Strong: never cleared while reachable. Soft: cleared under memory pressure. Weak: cleared at next GC. Phantom: `get()` is null, used with a queue for cleanup.
- `WeakHashMap`: weak keys; watch value-to-key references.
- `finalize()` is deprecated; use try-with-resources or `Cleaner`.
- **Trap:** a weak reference to something that is also strongly held is not cleared.
