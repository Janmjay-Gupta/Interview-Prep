---
id: spring-security-jwt
title: Spring Security basics and JWT authentication
subject: spring
group: quality
order: 2
level: Core
frequency: medium
tags: spring security, jwt, authentication, authorization, filter chain, bcrypt, csrf, oauth2, stateless, preauthorize
summary: The filter-chain model, authentication versus authorization, how a stateless JWT flow works end to end (and where it breaks), password hashing, CSRF and method security.
---

## What it is and why it exists

**Authentication** proves *who you are*; **authorization** decides *what you may do*. Spring Security implements both as a chain of **servlet filters** that run before your controllers, so security is enforced uniformly instead of scattered through code.

## Internal working

```mermaid
flowchart LR
  R["HTTP request"] --> F["FilterChainProxy<br/>(SecurityFilterChain)"]
  F --> J["JWT filter<br/>extract and validate token"]
  J --> A["AuthenticationManager<br/>to ProviderManager"]
  A --> SC["SecurityContextHolder<br/>(ThreadLocal) holds Authentication"]
  SC --> AU["Authorization:<br/>URL rules and method security"]
  AU --> C["Controller"]
```

- A single delegating filter hands each request to the matching **`SecurityFilterChain`**, an ordered list of filters (CORS, CSRF, authentication filters, exception translation, authorization).
- A successful login produces an **`Authentication`** object (principal, authorities) stored in the **`SecurityContextHolder`**, which is thread-bound (a `ThreadLocal`). Controllers and `@PreAuthorize` read it from there; async work on other threads must propagate it explicitly.
- **`AuthenticationManager`** delegates to `AuthenticationProvider`s, for example `DaoAuthenticationProvider` that loads a user via `UserDetailsService` and checks a hashed password.

```java
@Configuration @EnableMethodSecurity
class SecurityConfig {
    @Bean
    SecurityFilterChain api(HttpSecurity http, JwtAuthFilter jwtFilter) throws Exception {
        return http
            .csrf(csrf -> csrf.disable())                                   // safe only for stateless, token-in-header APIs
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/auth/**", "/actuator/health").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/orders/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class)
            .build();
    }
    @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(); }
}

@Service
class OrderService {
    @PreAuthorize("hasRole('ADMIN') or #ownerId == authentication.name")    // method-level rule
    Order find(String ownerId, long id) { /* ... */ return null; }
}
```

## JWT: how the flow works

1. The client posts credentials to `/auth/login`. The server verifies them (BCrypt) and returns a **signed JWT** (access token, short-lived, for example 15 minutes) and optionally a refresh token.
2. The client sends `Authorization: Bearer <token>` on every request.
3. The filter **validates the signature** (HMAC secret or RSA/EC public key), the **expiry (`exp`)**, issuer and audience, then builds the `Authentication` from the claims (`sub`, roles). **No database lookup or server session is needed**, which makes it easy to scale horizontally.

A JWT is three base64url parts (`header.payload.signature`). The payload is **encoded, not encrypted**: anyone can read it, so never put secrets in it. The signature only guarantees it was not tampered with.

**Trade-offs and failure modes:**

- **Revocation is hard:** a valid token stays valid until it expires. Mitigate with short lifetimes, refresh-token rotation, a denylist for logout/compromise, or a token version in the user record.
- **Storage:** `localStorage` is readable by any XSS script; an `HttpOnly`, `Secure`, `SameSite` cookie is safer against XSS but then you must handle CSRF. Know the trade-off.
- **Algorithm confusion / `alg: none`:** always enforce the expected algorithm and key on the server.
- **Large tokens** are sent on every request.
- For a real system prefer **OAuth2 / OpenID Connect** with a proper identity provider (Keycloak, Okta, Azure AD) and Spring's resource server support (`spring-boot-starter-oauth2-resource-server`) over hand-rolled JWT code.

## Other essentials

- **Passwords:** store only a slow, salted hash (**BCrypt**, Argon2, PBKDF2), never encrypt or use a fast hash like SHA-256.
- **CSRF:** forged requests exploiting browser-sent cookies. Needed for **session/cookie** authentication; typically disabled for stateless bearer-token APIs.
- **CORS:** a browser policy letting your Angular origin call the API; configure explicitly, never `*` with credentials.
- **Authorities vs roles:** `hasRole('ADMIN')` checks the authority `ROLE_ADMIN`.
- **Always HTTPS**; keep secrets out of source control; return 401 (not authenticated) and 403 (not allowed) correctly.

## Interview questions

````qa
Q: Explain how Spring Security works.
A: A delegating filter passes every request through a `SecurityFilterChain` of filters. Authentication filters build an `Authentication` (via `AuthenticationManager` and its providers, such as one backed by `UserDetailsService` and a `PasswordEncoder`) and store it in the `SecurityContextHolder`, a thread-bound context. Authorisation rules (URL-based or method-level like `@PreAuthorize`) then decide whether the request may reach the controller.

Q: Authentication vs authorization?
A: Authentication verifies identity (who are you). Authorization verifies permissions (what may you do). Failure returns 401 and 403 respectively.

Q: How does JWT authentication work in a Spring Boot API?
A: The login endpoint verifies credentials and issues a signed token with claims (subject, roles, expiry). The client sends it as a Bearer token; a filter validates signature and expiry, builds the Authentication from the claims and sets it in the SecurityContext. The server stays stateless, so any instance can serve any request.

Q: What are the drawbacks of JWT?
A: Tokens cannot be revoked before expiry without extra state, payloads are only encoded (not secret), a stolen token works until it expires, large tokens are sent each time, and storing them in the browser raises XSS or CSRF trade-offs. Use short lifetimes, refresh rotation and ideally an OAuth2/OIDC provider.

Q: Why use BCrypt for passwords?
A: It is deliberately slow and salted, with a tunable cost factor, so brute-forcing leaked hashes is expensive. Fast hashes like SHA-256 are unsuitable for passwords, and encryption is reversible.

Q: When can you disable CSRF protection?
A: For stateless APIs authenticated by a bearer token in a header, because browsers do not attach those automatically. If you use cookies or sessions, keep CSRF protection on.

Q: What is the SecurityContextHolder and why does it matter for async code?
A: It stores the current `Authentication` in a ThreadLocal. Work on other threads (`@Async`, executors, `CompletableFuture`) does not see it unless you propagate the context, for example with `DelegatingSecurityContextExecutor`.

Q: hasRole vs hasAuthority?
A: `hasRole("ADMIN")` checks for the authority `ROLE_ADMIN` (the `ROLE_` prefix is added), while `hasAuthority("ADMIN")` checks the exact string.
````

## Knowledge check

````quiz
Q: A user is logged in but not allowed to delete an order. Which status code is correct?
- 401 Unauthorized
+ 403 Forbidden
- 404 Not Found
- 400 Bad Request
E: 401 means unauthenticated; 403 means authenticated but not permitted.

Q: Is the payload of a signed JWT confidential?
- Yes, it is encrypted
+ No, it is only base64url-encoded and signed
- Only if HTTPS is used
- Only the header is visible
E: Anyone holding the token can read the claims; the signature only prevents tampering.

Q: Which is the right way to store passwords?
- SHA-256 hash
- AES encryption
+ BCrypt (or Argon2/PBKDF2) with salting
- Base64 encoding
E: Use a slow, salted, adaptive hash designed for passwords.
````

## Quick revision

- Filter chain, `Authentication` in a ThreadLocal `SecurityContextHolder`, providers, `UserDetailsService`.
- JWT: signed, stateless, short-lived; payload readable; revocation is the weakness.
- BCrypt for passwords; CSRF only for cookie sessions; CORS explicit.
- 401 = not authenticated, 403 = not authorised.
- **Trap:** "JWT is encrypted" is wrong; it is signed.
