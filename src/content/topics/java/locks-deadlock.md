---
id: locks-deadlock
title: synchronized, ReentrantLock, wait/notify and deadlock
subject: java
group: concurrency
order: 2
level: Advanced
frequency: high
tags: synchronized, monitor, reentrantlock, deadlock, wait notify, thread states, lock ordering, trylock, livelock, starvation, thread lifecycle
summary: How monitors work, synchronized versus ReentrantLock, the thread lifecycle, and how deadlocks form, get detected and get prevented.
---

## What it is and why it exists

When several threads update shared mutable state, you need **mutual exclusion** (only one thread in the critical section) and **visibility** (the next thread sees the previous one's writes). Java offers two families: the built-in **monitor** behind `synchronized`, and explicit locks in `java.util.concurrent.locks`.

## Fundamentals: monitors

Every Java object has an intrinsic **monitor**. Entering a `synchronized` block acquires it; leaving (even by exception) releases it.

- `synchronized` **instance method** locks `this`. `synchronized` **static method** locks the `Class` object. A block locks whatever object you name.
- Monitors are **reentrant**: a thread that holds the lock can enter another synchronized block on the same object; the JVM keeps a hold count.
- A thread that fails to get the monitor goes to the **BLOCKED** state in the monitor's entry set.

Try it: let T1 take the lock, then have T2 attempt to enter.

```widget
monitor-lock
```

## Internal working

HotSpot represents lock state in the object header's **mark word**. An uncontended lock stays cheap (a lightweight stack-based lock); when threads actually contend, the lock is **inflated** to a heavyweight monitor backed by an OS mutex, and waiting threads are parked. Biased locking, once used to make uncontended locking nearly free, was deprecated in JDK 15 and removed in JDK 18, so do not describe it as current behaviour.

### Thread states

```mermaid
stateDiagram-v2
  [*] --> NEW
  NEW --> RUNNABLE: start()
  RUNNABLE --> BLOCKED: waiting for a monitor
  BLOCKED --> RUNNABLE: monitor acquired
  RUNNABLE --> WAITING: wait(), join(), LockSupport.park()
  WAITING --> RUNNABLE: notify(), unpark(), joined thread ends
  RUNNABLE --> TIMED_WAITING: sleep(ms), wait(ms), tryLock(timeout)
  TIMED_WAITING --> RUNNABLE: timeout or notify
  RUNNABLE --> TERMINATED: run() returns
  TERMINATED --> [*]
```

`BLOCKED` means "waiting to enter a synchronized block"; `WAITING` means "waiting for another thread's signal".

### wait / notify

`wait()` releases the monitor and sleeps until another thread calls `notify()` or `notifyAll()` on the same object. Rules interviewers check:

1. Call them **only while holding the monitor** (otherwise `IllegalMonitorStateException`).
2. Always `wait()` inside a **`while` loop** that re-checks the condition, because of **spurious wakeups** and because another thread may consume the state first.
3. Prefer `notifyAll()` unless you are certain only one waiter can proceed; `notify()` can wake the wrong thread and cause a lost signal.

## synchronized vs ReentrantLock

| | `synchronized` | `ReentrantLock` |
| --- | --- | --- |
| Release | Automatic at block end | Manual: **`unlock()` in `finally`** |
| Try without blocking | No | `tryLock()` and `tryLock(timeout)` |
| Interruptible wait | No | `lockInterruptibly()` |
| Fairness | No | Optional `new ReentrantLock(true)` (slower, avoids starvation) |
| Multiple conditions | One wait set | Many `Condition`s |
| Introspection | No | `isLocked`, `getQueueLength`, `isHeldByCurrentThread` |

Default to `synchronized` for simple cases. Choose `ReentrantLock` when you need timeouts, interruptibility or several conditions. `ReentrantReadWriteLock` allows many readers or one writer; `StampedLock` adds optimistic reads.

```java
Lock lock = new ReentrantLock();
if (lock.tryLock(200, TimeUnit.MILLISECONDS)) {
    try { /* critical section */ }
    finally { lock.unlock(); }          // forgetting finally leaks the lock forever
} else {
    /* back off, retry, or fail fast */
}
```

## Deadlock

A deadlock needs **all four** conditions (Coffman):

1. **Mutual exclusion:** resources are held exclusively.
2. **Hold and wait:** a thread holds one resource while waiting for another.
3. **No preemption:** locks cannot be forcibly taken away.
4. **Circular wait:** T1 waits for what T2 holds and T2 waits for what T1 holds.

```java title="DeadlockDemo.java" run
import java.lang.management.ManagementFactory;
import java.lang.management.ThreadMXBean;
import java.util.concurrent.CountDownLatch;

public class DeadlockDemo {
    static final Object A = new Object(), B = new Object();

    static void lockBoth(Object first, Object second, CountDownLatch latch) {
        synchronized (first) {
            latch.countDown();
            try { latch.await(); } catch (InterruptedException e) { return; }   // both now hold their first lock
            synchronized (second) { System.out.println("never reached"); }
        }
    }

    public static void main(String[] args) throws Exception {
        CountDownLatch bothHoldFirst = new CountDownLatch(2);
        Thread t1 = new Thread(() -> lockBoth(A, B, bothHoldFirst), "worker-1");
        Thread t2 = new Thread(() -> lockBoth(B, A, bothHoldFirst), "worker-2");   // opposite order
        t1.setDaemon(true); t2.setDaemon(true);
        t1.start(); t2.start();

        ThreadMXBean mx = ManagementFactory.getThreadMXBean();
        long[] ids = null;
        for (int i = 0; i < 50 && ids == null; i++) { Thread.sleep(100); ids = mx.findDeadlockedThreads(); }
        System.out.println("deadlocked threads: " + (ids == null ? 0 : ids.length));
    }
}
```

```output
deadlocked threads: 2
```

### Detect, prevent, recover

- **Detect:** `jstack <pid>` or `jcmd <pid> Thread.print` prints "Found one Java-level deadlock" with the lock cycle; programmatically use `ThreadMXBean.findDeadlockedThreads()`. In production a deadlock shows up as requests hanging while CPU stays low and the thread pool is full of `BLOCKED` threads.
- **Prevent circular wait:** impose a **global lock order** (always lock the lower account id first). This is the standard fix for transfer-between-accounts.
- **Prevent hold-and-wait / no preemption:** use `tryLock` with a timeout, release everything and retry with backoff.
- **Reduce the need for locks:** immutable data, confinement to one thread, message passing, `ConcurrentHashMap`, atomic classes.
- **Never call unknown code (callbacks, overridable methods) while holding a lock.**

Related failures: **livelock** (threads keep reacting to each other and make no progress, such as two retrying tryLock loops without jitter) and **starvation** (a thread never gets the lock, often with unfair locks or priority issues).

> [!TRAP]
> Database deadlocks look similar but are detected by the DB, which kills one transaction. Inconsistent row-lock order across transactions is the cause, and the fix is the same: acquire in a consistent order and keep transactions short.

## Interview questions

````qa
Q: What is a deadlock and how can you prevent it?
A: Two or more threads wait forever on locks held by each other. It needs mutual exclusion, hold-and-wait, no preemption and circular wait. Break any one: acquire locks in a fixed global order, use `tryLock` with timeouts and back off, hold fewer locks for less time, or avoid locking via immutability and concurrent collections.

Q: How would you diagnose a deadlock in production?
A: Take a thread dump with `jstack <pid>` or `jcmd <pid> Thread.print` (several dumps a few seconds apart). The JVM reports "Found one Java-level deadlock" and lists which thread holds and waits for which monitor. Tools like VisualVM or JFR show the same, and `ThreadMXBean.findDeadlockedThreads()` can alert from inside the app.

Q: synchronized vs ReentrantLock?
A: `synchronized` is simpler, auto-released and enough for most code. `ReentrantLock` adds `tryLock`, timed and interruptible acquisition, optional fairness and multiple conditions, at the cost of manual `unlock()` in a `finally` block.

Q: What does it mean that synchronized is reentrant?
A: A thread already holding a monitor can acquire it again without blocking; the JVM tracks a hold count and releases only when it reaches zero. Without reentrancy, a synchronized method calling another synchronized method on the same object would deadlock itself.

Q: Why must wait() be called in a loop?
A: Because of spurious wakeups and because by the time the woken thread runs, another thread may have already changed the condition. The `while (!condition) wait();` pattern re-checks before proceeding.

Q: Difference between sleep() and wait()?
A: `sleep` pauses the current thread without releasing any monitor it holds and is a `Thread` static method. `wait` is an `Object` method that must be called holding the monitor, releases it while waiting, and resumes after `notify`/`notifyAll` or a timeout.

Q: BLOCKED vs WAITING thread states?
A: BLOCKED: trying to enter a synchronized block held by another thread. WAITING: waiting indefinitely for another thread's action via `wait()`, `join()` or `park()`. TIMED_WAITING is the same with a timeout.

Q: What is the difference between a static synchronized method and an instance one?
A: The static one locks the `Class` object (shared by all instances), the instance one locks `this`. They do not exclude each other, because they use different monitors.

Q: What are livelock and starvation?
A: Livelock: threads are active but keep undoing each other's progress, like two people stepping aside in a corridor. Starvation: a thread is perpetually denied the resource, for example by unfair lock acquisition. Fairness, randomised backoff and shorter critical sections mitigate them.

Q: When would you use a ReadWriteLock?
A: When reads greatly outnumber writes and read sections are non-trivial, so many readers can proceed in parallel and a writer gets exclusivity. For tiny sections the bookkeeping can cost more than a plain lock.
````

## Knowledge check

````quiz
Q: Two threads call `a.transfer(b)` and `b.transfer(a)`, each locking `this` then the argument. What is the likely failure and the standard fix?
+ Deadlock; lock accounts in a consistent order such as by id
- Livelock; add more threads
- Starvation; use `volatile`
- Data race; remove the locks
E: Opposite acquisition orders create a circular wait. A global lock order removes it.

Q: Which call must be made inside a `synchronized` block on the same object?
- `Thread.sleep()`
+ `Object.wait()`
- `Thread.yield()`
- `Thread.join()`
E: `wait()`, `notify()` and `notifyAll()` require holding the object's monitor.

Q: A thread cannot enter a `synchronized` block because another thread holds the monitor. Its state is:
- WAITING
- TIMED_WAITING
+ BLOCKED
- RUNNABLE
E: BLOCKED is the state for monitor-entry contention.
````

## Quick revision

- Monitor per object, reentrant. Instance sync locks `this`; static locks the `Class`.
- `wait` in a loop; `notifyAll` by default.
- `ReentrantLock`: tryLock, interruptible, fair, many conditions; **unlock in finally**.
- Deadlock = 4 conditions. Fix with lock ordering or tryLock/timeouts. Diagnose with `jstack`.
- **Trap:** `sleep` keeps locks, `wait` releases them.
