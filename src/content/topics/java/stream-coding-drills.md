---
id: stream-coding-drills
title: Stream API coding drills
subject: java
group: functional
order: 3
level: Practice
frequency: high
tags: stream coding, groupingby, partitioningby, tomap, second highest salary, first non-repeating, collectors, interview coding
summary: Fifteen timed Stream API problems that EPAM-style rounds keep asking, with verified solutions, the exact syntax, and the trap in each.
---

## How to use this page

Interviewers for this level often ask for Stream code on a whiteboard or editor, and reports mention that **exact syntax** is judged. For each drill: cover the solution, write yours in under 4 minutes, run it mentally on the sample data, then compare.

The program below is one runnable file containing all fifteen drills, using a small `Employee` record. It compiles and produces the output shown.

## All fifteen drills in one runnable file

```java title="StreamDrills.java" run
import java.util.*;
import java.util.function.Function;
import java.util.stream.*;

import static java.util.stream.Collectors.*;

public class StreamDrills {
    record Employee(int id, String name, String dept, double salary) {}

    public static void main(String[] args) {
        List<Employee> emps = List.of(
            new Employee(1, "Asha", "IT", 90000), new Employee(2, "Ravi", "HR", 70000),
            new Employee(3, "Meera", "IT", 120000), new Employee(4, "Karan", "Finance", 85000),
            new Employee(5, "Sana", "HR", 95000), new Employee(6, "John", "IT", 90000));

        // 1. Character frequency (insertion ordered)
        Map<Character, Long> freq = "swiss".chars().mapToObj(c -> (char) c)
            .collect(groupingBy(Function.identity(), LinkedHashMap::new, counting()));
        System.out.println("1  " + freq);

        // 2. Index of the first non-repeating character
        String word = "swiss";
        int idx = freq.entrySet().stream().filter(e -> e.getValue() == 1)
            .map(e -> word.indexOf(e.getKey())).findFirst().orElse(-1);
        System.out.println("2  " + idx);

        // 3. Second-highest distinct salary
        System.out.println("3  " + emps.stream().map(Employee::salary).distinct()
            .sorted(Comparator.reverseOrder()).skip(1).findFirst().orElseThrow());

        // 4. Average salary per department
        System.out.println("4  " + emps.stream().collect(groupingBy(Employee::dept, TreeMap::new, averagingDouble(Employee::salary))));

        // 5. Highest paid employee per department
        System.out.println("5  " + emps.stream().collect(groupingBy(Employee::dept, TreeMap::new,
            collectingAndThen(maxBy(Comparator.comparingDouble(Employee::salary)), o -> o.orElseThrow().name()))));

        // 6. Partition: starts with A/a vs the rest; join the A/a side with commas
        List<String> input = List.of("Apple", "banana", "avocado", "Cherry", "apricot", "Date");
        Map<Boolean, List<String>> parts = input.stream().collect(partitioningBy(s -> s.toLowerCase().startsWith("a")));
        System.out.println("6  " + String.join(",", parts.get(true)) + " | rest=" + parts.get(false));

        // 7. List to Map with a merge function for duplicate keys
        System.out.println("7  " + emps.stream().collect(toMap(Employee::dept, Employee::name, (a, b) -> a + "|" + b, TreeMap::new)));

        // 8. flatMap, distinct, sorted
        System.out.println("8  " + Stream.of(List.of(3, 1, 2), List.of(2, 5), List.of(1, 9))
            .flatMap(List::stream).distinct().sorted().toList());

        // 9. Sort by department asc, then salary desc, then name
        System.out.println("9  " + emps.stream().sorted(Comparator.comparing(Employee::dept)
            .thenComparing(Employee::salary, Comparator.reverseOrder()).thenComparing(Employee::name))
            .map(Employee::name).toList());

        // 10. Cube each number, keep > 100, average
        System.out.println("10 " + IntStream.rangeClosed(1, 6).map(n -> n * n * n).filter(n -> n > 100).average().orElse(0));

        // 11. Word frequency sorted by count desc, then alphabetically
        System.out.println("11 " + Arrays.stream("to be or not to be that is the question to".split(" "))
            .collect(groupingBy(Function.identity(), counting())).entrySet().stream()
            .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder()).thenComparing(Map.Entry.comparingByKey()))
            .map(e -> e.getKey() + "=" + e.getValue()).toList());

        // 12. Find duplicates
        System.out.println("12 " + Stream.of(1, 2, 3, 2, 4, 3, 5).collect(groupingBy(Function.identity(), TreeMap::new, counting()))
            .entrySet().stream().filter(e -> e.getValue() > 1).map(Map.Entry::getKey).toList());

        // 13. Even/odd counts
        System.out.println("13 " + IntStream.rangeClosed(1, 10).boxed().collect(partitioningBy(n -> n % 2 == 0, counting())));

        // 14. Uppercase names with prefix and suffix
        System.out.println("14 " + emps.stream().map(e -> e.name().toUpperCase()).collect(joining(",", "<", ">")));

        // 15. Sentence to word -> length (insertion ordered)
        System.out.println("15 " + Arrays.stream("streams are lazy".split(" "))
            .collect(toMap(Function.identity(), String::length, (a, b) -> a, LinkedHashMap::new)));
    }
}
```

```output
1  {s=3, w=1, i=1}
2  1
3  95000.0
4  {Finance=85000.0, HR=82500.0, IT=100000.0}
5  {Finance=Karan, HR=Sana, IT=Meera}
6  Apple,avocado,apricot | rest=[banana, Cherry, Date]
7  {Finance=Karan, HR=Ravi|Sana, IT=Asha|Meera|John}
8  [1, 2, 3, 5, 9]
9  [Karan, Sana, Ravi, Meera, Asha, John]
10 170.5
11 [to=3, be=2, is=1, not=1, or=1, question=1, that=1, the=1]
12 [2, 3]
13 {false=5, true=5}
14 <ASHA,RAVI,MEERA,KARAN,SANA,JOHN>
15 {streams=7, are=3, lazy=4}
```

## What each drill is really testing

| # | Drill | Key idea | Trap |
| --- | --- | --- | --- |
| 1 | Character frequency | `groupingBy(identity(), LinkedHashMap::new, counting())` | `"swiss".chars()` gives `int`s: box with `mapToObj(c -> (char) c)` |
| 2 | First non-repeating index (`swiss` gives `1`) | Keep insertion order (`LinkedHashMap`), take the first entry with count 1, then `indexOf` | A plain `HashMap` has no order, so "first" is undefined |
| 3 | Second-highest salary | `distinct().sorted(reverseOrder()).skip(1).findFirst()` | Without `distinct`, two people with the top salary make the answer wrong |
| 4 | Average salary per department | Downstream collector `averagingDouble` | Result is `Map<String, Double>`, not a list |
| 5 | Highest paid per department | `collectingAndThen(maxBy(...), ...)` | `maxBy` returns an `Optional`, which must be unwrapped |
| 6 | Partition strings by A/a, join one side | `partitioningBy` then `String.join(",", parts.get(true))` | Case-insensitive test: `toLowerCase().startsWith("a")` |
| 7 | List to Map | `toMap(k, v, merge, TreeMap::new)` | Duplicate keys throw `IllegalStateException` without a merge function |
| 8 | Flatten lists | `flatMap(List::stream)` | `map` would give a stream of streams |
| 9 | Multi-field sort | `comparing(...).thenComparing(..., reverseOrder())` | `reversed()` on a whole chain reverses everything, not the last key |
| 10 | Cube, filter > 100, average | `IntStream.average()` returns `OptionalDouble` | Use primitive streams to avoid boxing |
| 11 | Word frequency sorted | `Map.Entry.<String, Long>comparingByValue(reverseOrder()).thenComparing(comparingByKey())` | Explicit type witness needed for the generic method |
| 12 | Find duplicates | Group and count, keep count > 1 | Stateful `filter(seen::add)` works sequentially but is not safe in parallel |
| 13 | Even/odd counts | `partitioningBy(pred, counting())` | Both keys always present, even when one side is empty |
| 14 | Join with prefix and suffix | `joining(",", "<", ">")` | Three-argument form adds prefix and suffix once, not per element |
| 15 | Word to length map | `toMap(identity(), String::length, (a, b) -> a, LinkedHashMap::new)` | Default `toMap` gives a `HashMap` and no order |

## Interview questions

````qa
Q: Find the second-highest salary using streams.
A: `emps.stream().map(Employee::salary).distinct().sorted(Comparator.reverseOrder()).skip(1).findFirst()`. `distinct` handles ties at the top; the result is an `Optional` because the list may have fewer than two distinct salaries. For large data a single pass tracking the top two values is O(n) instead of O(n log n).

Q: Find the index of the first non-repeating character in "swiss".
A: Count characters in a `LinkedHashMap` (so insertion order is preserved), take the first entry whose count is 1 and call `indexOf` on the string. For `swiss` the counts are s=3, w=1, i=1, so `w` comes first and the answer is 1. Non-stream version: two passes, a `int[256]` count array and then a scan.

Q: Partition a list of strings by whether they start with A or a, then join the matching ones with commas.
A: `Map<Boolean, List<String>> p = list.stream().collect(partitioningBy(s -> s.toLowerCase().startsWith("a")));` then `String.join(",", p.get(true))`. The `false` list holds the remaining strings. Use `regionMatches` or `toLowerCase(Locale.ROOT)` if locale matters.

Q: Convert a List<Employee> to a Map<Integer, Employee> by id. What can go wrong?
A: `toMap(Employee::id, Function.identity())` throws `IllegalStateException` on duplicate ids and `NullPointerException` on null values. Pass a merge function, or use `groupingBy` if multiple employees per key are legitimate.

Q: Group employees by department and get the count in each.
A: `groupingBy(Employee::dept, counting())` gives `Map<String, Long>`. Use a `TreeMap::new` supplier when you need sorted keys.

Q: Convert a list of words to a single comma-separated string without a trailing comma.
A: `String.join(",", words)` or `words.stream().collect(joining(","))`. `joining` handles the separator between elements only, so no trailing comma.

Q: How do you sort by department ascending and salary descending?
A: `Comparator.comparing(Employee::dept).thenComparing(Employee::salary, Comparator.reverseOrder())`. Chain `thenComparing` for tie-breakers.

Q: Cube each number, keep those above 100 and find the average.
A: `IntStream.rangeClosed(1, 6).map(n -> n * n * n).filter(n -> n > 100).average().orElse(0)` gives 170.5 for 1 to 6. `average()` returns an `OptionalDouble`, so handle the empty case.
````

## Knowledge check

````quiz
Q: What does `partitioningBy(pred, counting())` return when no element matches `pred`?
- A map with only the `false` key
+ A map with both keys, `true` mapped to 0
- An empty map
- null
E: `partitioningBy` always produces both `true` and `false` entries.

Q: Which collector gives a map ordered by insertion when collecting with `toMap`?
- `toMap(k, v)`
- `toMap(k, v, merge)`
+ `toMap(k, v, merge, LinkedHashMap::new)`
- `toSortedMap`
E: The four-argument overload takes a map supplier. Without it you get an unordered `HashMap`.
````

## Quick revision

- `groupingBy` for buckets, `partitioningBy` for yes/no, `toMap` needs a merge function.
- `LinkedHashMap::new` when order matters; `TreeMap::new` when sorted keys matter.
- Unwrap `Optional` from `maxBy`, `findFirst`, `average`.
- **Trap:** forgetting `distinct()` for "Nth highest" questions.
