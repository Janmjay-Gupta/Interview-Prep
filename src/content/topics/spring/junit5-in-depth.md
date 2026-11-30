---
id: junit5-in-depth
title: JUnit 5 in depth: lifecycle, @BeforeAll, annotations and Mockito details
subject: spring
group: quality
order: 3
level: Core
frequency: high
tags: junit, junit 5, beforeall, beforeeach, annotations, parameterizedtest, nested, testinstance, assertall, assertthrows, mockito, argument matchers, timeout, tempdir
summary: The complete JUnit 5 annotation set and lifecycle order, why @BeforeAll is static (and when it need not be), parameterized and nested tests, assertion and Mockito pitfalls, and the JUnit 4 equivalents.
---

## What it is and why it exists

JUnit 5 is the standard Java test framework: **Platform** (launches tests), **Jupiter** (the programming model and engine for JUnit 5 tests) and **Vintage** (runs old JUnit 3 and 4 tests). Knowing the annotations is table stakes; the interview depth is the **lifecycle**: what runs when, and how many test-class instances exist.

## Lifecycle and the @BeforeAll question

By default JUnit creates a **new instance of the test class for every test method** (`Lifecycle.PER_METHOD`), so instance fields never leak between tests.

```mermaid
sequenceDiagram
  participant J as JUnit
  participant T as Test class
  J->>T: @BeforeAll (once, before everything)
  loop each test method
    J->>T: create a NEW instance
    J->>T: @BeforeEach
    J->>T: @Test method
    J->>T: @AfterEach
  end
  J->>T: @AfterAll (once, after everything)
```

- **`@BeforeAll` / `@AfterAll`** run **once per class**: use them for expensive shared setup (start a Testcontainers database, build a heavy fixture).
- They must be **`static`** because they run *before any instance exists* (with the default per-method lifecycle there is no instance yet to call them on).
- **Exception:** with **`@TestInstance(Lifecycle.PER_CLASS)`** JUnit creates **one instance for the whole class**, so `@BeforeAll`/`@AfterAll` may be **non-static** (handy in Kotlin or with `@Nested` classes) and instance fields are shared across tests, so tests must not depend on each other.
- `@BeforeEach`/`@AfterEach` run around every test for per-test setup and cleanup. Order of methods with the same annotation is deterministic but not obvious: do not depend on it.

## The annotations

| Annotation | Purpose |
| --- | --- |
| `@Test` | A test method (package-private is fine) |
| `@BeforeEach`, `@AfterEach` | Run around each test |
| `@BeforeAll`, `@AfterAll` | Once per class; static unless `PER_CLASS` |
| `@DisplayName("...")` | Readable name in reports |
| `@Disabled("reason")` | Skip a test or class |
| `@Nested` | Group related tests in an inner (non-static) class with its own lifecycle |
| `@Tag("slow")` | Label for filtering in build tools |
| `@ParameterizedTest` + a source | Run one test with many inputs |
| `@RepeatedTest(n)` | Repeat a test |
| `@TestFactory` | Generate tests dynamically |
| `@Timeout(2)` | Fail if a test takes too long |
| `@TempDir` | Inject a temporary directory deleted afterwards |
| `@ExtendWith(...)` | Register extensions (Mockito, Spring) |
| `@TestMethodOrder`, `@Order` | Control execution order (avoid relying on it) |
| `@EnabledOnOs`, `@EnabledIfEnvironmentVariable` | Conditional execution |

**Parameterized sources:** `@ValueSource(ints = {1,2,3})`, `@CsvSource({"a,1","b,2"})`, `@MethodSource("data")`, `@EnumSource`, `@NullAndEmptySource`.

```java
class PriceCalculatorTest {

    private static ExpensiveFixture fixture;                 // shared, so created once

    @BeforeAll static void startFixture() { fixture = ExpensiveFixture.start(); }
    @AfterAll  static void stopFixture()  { fixture.stop(); }

    private PriceCalculator calc;
    @BeforeEach void init() { calc = new PriceCalculator(fixture.rates()); }   // fresh per test

    @ParameterizedTest(name = "{0} units cost {1}")
    @CsvSource({"1,10.00", "10,95.00", "100,900.00"})
    void appliesVolumeDiscount(int units, BigDecimal expected) {
        assertEquals(0, expected.compareTo(calc.priceFor(units)));       // compareTo, not equals, for BigDecimal
    }

    @Test
    void rejectsNegativeUnits() {
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> calc.priceFor(-1));
        assertEquals("units must be positive", ex.getMessage());
    }

    @Test
    void reportsEveryFailureAtOnce() {
        assertAll("order totals",
            () -> assertEquals(3, order.items().size()),
            () -> assertEquals(new BigDecimal("30.00"), order.total()));
    }
}
```

## Assertions and assumptions

- `assertEquals(expected, actual)` (expected first), `assertTrue`, `assertNotNull`, `assertThrows` (also returns the exception for inspection), `assertAll` (reports **all** failures, not just the first), `assertTimeout`, `assertIterableEquals`.
- **Assumptions** (`assumeTrue(...)`) *abort* (skip) a test when a precondition is not met, rather than failing it.
- AssertJ (`assertThat(x).isEqualTo(y)`) is a popular fluent alternative.

## Mockito details that cause failures

```java
@ExtendWith(MockitoExtension.class)           // strict stubs: unused stubbing fails the test
class OrderServiceTest {
    @Mock PaymentClient payments;
    @InjectMocks OrderService service;
}
```

- **Matchers rule:** if you use a matcher for one argument, you must use matchers for **all** of them: `verify(repo).save(eq(1L), any())`, not `save(1L, any())`.
- `when(mock.call()).thenReturn(x)` vs `doReturn(x).when(spy).call()` for spies and void methods (`doThrow`, `doNothing`).
- `verify(mock, times(1))`, `never()`, `atLeastOnce()`, `verifyNoMoreInteractions`, `ArgumentCaptor`.
- Spring: `@MockBean` / `@MockitoBean` replaces a bean in the application context, which makes the context unique and **slower** if overused (each distinct set of mocks creates a new cached context).
- Do not mock what you do not own without a wrapper, and do not mock value objects.

## JUnit 4 to 5 mapping

| JUnit 4 | JUnit 5 |
| --- | --- |
| `@Before`, `@After` | `@BeforeEach`, `@AfterEach` |
| `@BeforeClass`, `@AfterClass` | `@BeforeAll`, `@AfterAll` |
| `@Ignore` | `@Disabled` |
| `@Test(expected = X.class)` | `assertThrows(X.class, ...)` |
| `@Test(timeout = ...)` | `@Timeout` |
| `@RunWith`, `@Rule` | `@ExtendWith` |
| `@Category` | `@Tag` |

## Interview questions

````qa
Q: What is @BeforeAll and why is it static?
A: `@BeforeAll` runs once before all tests in a class, for expensive shared setup. JUnit creates a new test-class instance per test method by default, so no instance exists yet when `@BeforeAll` runs, hence it must be static. With `@TestInstance(Lifecycle.PER_CLASS)` there is a single instance, so `@BeforeAll` and `@AfterAll` can be non-static.

Q: Explain the JUnit 5 lifecycle annotations and their order.
A: `@BeforeAll` once, then for each test: a new instance, `@BeforeEach`, the `@Test`, `@AfterEach`, and finally `@AfterAll` once. Test instances are per method by default, so fields are not shared between tests.

Q: JUnit 4 vs JUnit 5?
A: JUnit 5 is modular (Platform, Jupiter, Vintage), requires Java 8+, replaces runners and rules with the `@ExtendWith` extension model, renames lifecycle annotations, adds parameterized, nested and dynamic tests, `assertAll`, `assertThrows` and can run JUnit 4 tests through Vintage.

Q: How do you write a parameterized test?
A: Annotate with `@ParameterizedTest` and provide inputs through a source such as `@ValueSource`, `@CsvSource`, `@MethodSource` or `@EnumSource`; JUnit runs the method once per argument set, with the name template showing the values.

Q: How do you test that a method throws an exception?
A: `assertThrows(ExpectedException.class, () -> code())`, which returns the exception so you can assert its message or cause. It is more precise than JUnit 4's `expected`, which could not say which line threw.

Q: What does @Nested do?
A: Declares an inner class that groups related tests and has its own lifecycle callbacks while sharing the outer class's context, giving readable hierarchical test structure (for example "when the cart is empty").

Q: What is the difference between assertAll and several asserts in a row?
A: A sequence of asserts stops at the first failure; `assertAll` evaluates all the supplied checks and reports every failure together.

Q: Why does Mockito complain when I mix matchers and raw values?
A: When any argument uses a matcher, all arguments must use matchers, so wrap literals with `eq(...)`.

Q: What are the downsides of @SpringBootTest and @MockBean everywhere?
A: Each distinct context configuration is built and cached separately, so many different mock combinations produce many slow application contexts. Prefer plain unit tests and slice tests, and share a context configuration where possible.
````

## Knowledge check

````quiz
Q: With default settings, how many instances of a test class does JUnit 5 create for a class with 4 tests?
- 1
+ 4 (one per test method)
- 5
- 0
E: Per-method lifecycle gives every test a fresh instance.

Q: When may `@BeforeAll` be a non-static method?
- Never
+ With `@TestInstance(Lifecycle.PER_CLASS)`
- Only in `@Nested` classes with `@Disabled`
- Only with Mockito
E: A single instance exists in the per-class lifecycle.

Q: `verify(repo).save(1L, any())` throws `InvalidUseOfMatchersException`. Fix:
- Remove `any()`
+ `verify(repo).save(eq(1L), any())`
- Use `doReturn`
- Add `@Disabled`
E: Once one argument uses a matcher, all must.
````

## Quick revision

- Lifecycle: `@BeforeAll` (static) once, per test: new instance, `@BeforeEach`, test, `@AfterEach`, then `@AfterAll`.
- `PER_CLASS` allows non-static `@BeforeAll` and shares state.
- Parameterized sources; `assertThrows`; `assertAll`; assumptions skip rather than fail.
- Mockito: all matchers or none; strict stubs; `doReturn` for spies; mind `@MockBean` context cost.
- **Trap:** tests that depend on execution order or shared mutable state.
