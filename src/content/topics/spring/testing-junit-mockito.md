---
id: testing-junit-mockito
title: Testing: JUnit 5, Mockito, test doubles and Spring test slices
subject: spring
group: quality
order: 1
level: Core
frequency: high
tags: junit, junit 5, junit 4, mockito, mock, stub, spy, test doubles, springboottest, webmvctest, testcontainers, unit testing
summary: Why unit tests exist, JUnit 4 versus 5, the difference between stub, mock, spy and fake, Mockito usage with its traps, and which Spring test slice to choose.
---

## What it is and why it exists

Automated tests let you change code with confidence: they catch regressions in seconds instead of in production, document intended behaviour and force testable design (small units, injected dependencies). Aim for many fast **unit tests**, fewer **integration tests** and a thin layer of end-to-end tests (the test pyramid).

## JUnit 4 vs JUnit 5

JUnit 5 = **Platform** (launches tests) + **Jupiter** (the new programming model and engine) + **Vintage** (runs old JUnit 3/4 tests).

| | JUnit 4 | JUnit 5 (Jupiter) |
| --- | --- | --- |
| Java version | 5+ | 8+ |
| Extension model | `@RunWith`, `@Rule` (separate mechanisms, one runner per class) | Single composable `@ExtendWith` |
| Lifecycle | `@Before`, `@After`, `@BeforeClass`, `@AfterClass` | `@BeforeEach`, `@AfterEach`, `@BeforeAll`, `@AfterAll` |
| Disable | `@Ignore` | `@Disabled` |
| Parameterised tests | extra library/runner | built-in `@ParameterizedTest` |
| Grouping | none | `@Nested`, `@DisplayName`, `@Tag` |
| Exceptions | `@Test(expected=...)` | `assertThrows` (precise: which call throws) |
| Visibility | test methods public | package-private is fine |

## Test doubles: stub, mock, spy, fake

| Double | What it is | Verifies behaviour? |
| --- | --- | --- |
| **Dummy** | Passed to fill a parameter, never used | no |
| **Stub** | Returns **canned answers** to calls | no (state-based test) |
| **Mock** | Records calls and lets you **verify interactions** (`verify(repo).save(x)`) | yes (behaviour-based test) |
| **Spy** | Wraps a **real** object: real methods run unless stubbed, calls are recorded | yes |
| **Fake** | A working lightweight implementation (in-memory repository, H2) | no |

**Mockito** is the mocking library for Java: it generates these doubles at runtime.

```java
@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock PaymentClient payments;
    @Mock OrderRepository repo;
    @InjectMocks OrderService service;            // constructor-injects the mocks above

    @Test
    void placeOrder_savesOrder_whenPaymentSucceeds() {
        when(payments.charge(any())).thenReturn(PaymentResult.success("tx-1"));     // stubbing

        Order saved = service.placeOrder(new OrderRequest("sku-1", 2));

        assertEquals("tx-1", saved.getPaymentRef());
        verify(repo).save(any(Order.class));                                          // interaction check
        verifyNoMoreInteractions(repo);
    }

    @Test
    void placeOrder_doesNotSave_whenPaymentFails() {
        when(payments.charge(any())).thenThrow(new PaymentDeclinedException());

        assertThrows(PaymentDeclinedException.class, () -> service.placeOrder(new OrderRequest("sku-1", 2)));

        verify(repo, never()).save(any());
    }

    @Test
    void capturesArgument() {
        ArgumentCaptor<Order> captor = ArgumentCaptor.forClass(Order.class);
        service.placeOrder(new OrderRequest("sku-1", 2));
        verify(repo).save(captor.capture());
        assertEquals(2, captor.getValue().getQuantity());
    }
}
```

### Mockito traps

- **Spies and `when`:** `when(spy.method())` actually **calls the real method** during stubbing. Use `doReturn(x).when(spy).method()`.
- **Over-mocking:** mocking everything tests the mocks, not the behaviour, and breaks on every refactor. Mock **boundaries** (DB, HTTP, clock) and use real objects for pure logic.
- **Strict stubs:** with `MockitoExtension` unused stubs fail the test (`UnnecessaryStubbingException`), which keeps tests clean.
- Mocking `final` classes/static methods needs the inline mock maker (default in Mockito 5) or `mockStatic`; if you need it often, the design is the problem.
- Don't mock types you don't own without a wrapper; wrap the third-party SDK in your own interface and mock that.

## Testing in a Spring Boot application

| Annotation | Loads | Use |
| --- | --- | --- |
| *none* (`@ExtendWith(MockitoExtension.class)`) | no Spring at all | Unit tests of services: fastest, **default choice** |
| `@WebMvcTest(Controller.class)` | MVC slice: controller, advice, JSON; services replaced with `@MockitoBean`/`@MockBean` | Request mapping, validation, status codes, error format via `MockMvc` |
| `@DataJpaTest` | JPA slice with an embedded DB by default | Repository queries, mappings |
| `@SpringBootTest` | The whole application context | A few end-to-end integration tests |

- Prefer **Testcontainers** (a real PostgreSQL/Kafka in Docker) over H2 when SQL dialect or locking behaviour matters; H2 can hide production-only bugs.
- Make tests **deterministic**: inject a `Clock`, avoid `Thread.sleep`, don't share mutable state between tests, isolate data.
- Naming: `method_expectedBehaviour_whenCondition`. One behaviour per test. Arrange, Act, Assert.

## Interview questions

````qa
Q: Why is unit testing needed?
A: It gives fast feedback and a safety net for refactoring, documents expected behaviour, catches regressions before release and drives cleaner designs with small, injectable units. It is far cheaper to find a bug in a millisecond unit test than in production, and tests make continuous delivery safe.

Q: JUnit 4 vs JUnit 5?
A: JUnit 5 is modular (Platform, Jupiter, Vintage), requires Java 8+, replaces runners and rules with one `@ExtendWith` extension model, renames lifecycle annotations (`@BeforeEach`, `@BeforeAll`), adds `@ParameterizedTest`, `@Nested`, `@DisplayName`, `assertThrows` and supports running JUnit 4 tests through Vintage.

Q: What is the difference between a stub, a mock and a spy?
A: A stub returns canned values so the code under test can run. A mock additionally records interactions so you can verify calls (`verify`). A spy wraps a real object, running real methods unless stubbed, and records calls. A fake is a real but simplified implementation like an in-memory repository.

Q: What is Mockito and how does it work?
A: A mocking framework that generates test doubles at runtime (via bytecode generation), lets you stub behaviour with `when(...).thenReturn(...)`, verify interactions with `verify(...)` and capture arguments with `ArgumentCaptor`. `MockitoExtension` handles `@Mock` and `@InjectMocks` and enforces strict stubbing.

Q: Why does `when(spy.foo())` behave unexpectedly?
A: Because evaluating `spy.foo()` inside `when` calls the real method (possibly with side effects or exceptions). Use `doReturn(value).when(spy).foo()` to stub without invoking it.

Q: @SpringBootTest vs @WebMvcTest vs plain unit test?
A: Plain Mockito unit tests start no Spring and are fastest, ideal for service logic. `@WebMvcTest` loads only the web layer for controller behaviour and JSON/validation tests with `MockMvc`. `@SpringBootTest` loads the full context for a handful of integration tests. Slices keep the test suite fast.

Q: What makes a good unit test?
A: Fast, isolated, deterministic, readable, testing one behaviour with a clear arrange-act-assert structure and meaningful names. It fails for one reason, doesn't depend on test order, time or external systems, and asserts outcomes not implementation details.

Q: How do you test code that depends on time or randomness?
A: Inject a `Clock` or a random source and supply a fixed one in tests, instead of calling `Instant.now()` or `Math.random()` directly.

Q: H2 vs Testcontainers for repository tests?
A: H2 is fast and easy but differs from production databases in dialect, locking and functions. Testcontainers runs the real database in a container for higher fidelity at the cost of speed and needing Docker.
````

## Knowledge check

````quiz
Q: Which statement describes a mock rather than a stub?
- It returns canned data only
+ It records interactions so the test can verify calls
- It is a real in-memory implementation
- It is never used by the code under test
E: Verifying interactions is the defining feature of a mock.

Q: How do you stub a method on a Mockito spy without calling the real method?
- `when(spy.foo()).thenReturn(1)`
+ `doReturn(1).when(spy).foo()`
- `spy.foo(1)`
- `verify(spy).foo()`
E: The `when(spy.foo())` form invokes the real method during stubbing.

Q: Which Spring test annotation loads only the web layer?
- `@SpringBootTest`
- `@DataJpaTest`
+ `@WebMvcTest`
- `@ExtendWith(SpringExtension.class)` alone
E: `@WebMvcTest` is the MVC slice; services must be mocked.
````

## Quick revision

- JUnit 5 = Platform + Jupiter + Vintage; `@ExtendWith`; `@BeforeEach`; `assertThrows`; parameterised and nested tests.
- Stub = canned answers, mock = verify interactions, spy = real object wrapped, fake = working simplified impl.
- Mockito: `when/thenReturn`, `verify`, `ArgumentCaptor`, `doReturn` for spies.
- Slices: none (fast) > `@WebMvcTest` / `@DataJpaTest` > `@SpringBootTest`.
- **Trap:** over-mocking tests the mocks and blocks refactoring.
