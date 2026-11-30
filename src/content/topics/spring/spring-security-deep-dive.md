---
id: spring-security-deep-dive
title: Spring Security in depth: filter chain, authentication, OAuth2 and common attacks
subject: spring
group: quality
order: 4
level: Advanced
frequency: high
tags: spring security, filter chain, authentication manager, provider manager, oauth2, resource server, jwt, csrf, cors, session fixation, method security, owasp, password encoder, securityfilterchain
summary: The full request path through the security filter chain, how authentication objects are produced and stored, resource-server JWT validation, method security, CSRF/CORS/session issues and the vulnerabilities interviewers expect you to name.
---

## What it is and why it exists

This topic builds on the basics page. Spring Security is a **chain of servlet filters in front of your controllers** that (1) works out *who the caller is* (authentication), (2) decides *whether they may do this* (authorisation), and (3) adds protections (CSRF, headers, session handling). Understanding the chain explains almost every "why am I getting 401/403?" question.

## Internal working: the request path

```mermaid
sequenceDiagram
  participant C as Client
  participant F as FilterChainProxy
  participant A as Authentication filter
  participant M as AuthenticationManager (ProviderManager)
  participant P as AuthenticationProvider
  participant S as SecurityContextHolder
  participant Z as AuthorizationFilter
  participant X as Controller
  C->>F: HTTP request
  F->>A: matching SecurityFilterChain runs its filters
  A->>M: authenticate(unauthenticated token)
  M->>P: ask each provider that supports this token type
  P-->>M: authenticated Authentication (principal + authorities)
  M-->>A: result
  A->>S: store Authentication in the SecurityContext
  A->>Z: continue the chain
  Z->>Z: check rules (URL / method) against authorities
  Z->>X: allowed: controller runs
  Z-->>C: denied: 401 (anonymous) or 403 (authenticated, not permitted)
```

- A servlet filter (`DelegatingFilterProxy`) hands each request to **`FilterChainProxy`**, which picks the first **`SecurityFilterChain`** whose matcher fits the URL. You can define several chains (for example `/api/**` stateless with JWT and `/admin/**` with form login).
- Filters run in a **fixed order**, roughly: security-context loading, CORS, CSRF, logout, **authentication filters** (`UsernamePasswordAuthenticationFilter` for form login, `BasicAuthenticationFilter`, `BearerTokenAuthenticationFilter` for JWTs), anonymous authentication, `ExceptionTranslationFilter` (turns exceptions into 401/403 responses), and finally **`AuthorizationFilter`**.
- **`Authentication`** holds the principal, credentials and **authorities** (roles and permissions). It lives in the **`SecurityContextHolder`**, which is thread-bound (a `ThreadLocal`), cleared after the request. For session apps it is saved in the HTTP session.
- **`AuthenticationManager`** is implemented by `ProviderManager`, which tries its **`AuthenticationProvider`s**. The common one, `DaoAuthenticationProvider`, calls your **`UserDetailsService`** to load the user and a **`PasswordEncoder`** to check the password.
- **401 vs 403:** 401 = not authenticated (or bad credentials); 403 = authenticated but not allowed. A missing CSRF token on a state-changing request also gives 403.

## A modern configuration (Spring Security 6 style)

```java
@Configuration
@EnableMethodSecurity                                   // enables @PreAuthorize and friends
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
            .csrf(csrf -> csrf.disable())              // stateless bearer-token API only
            .cors(Customizer.withDefaults())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/actuator/health/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/products/**").hasAuthority("SCOPE_products.read")
                .requestMatchers("/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()))   // validate JWTs from an identity provider
            .build();
    }

    @Bean PasswordEncoder passwordEncoder() { return PasswordEncoderFactories.createDelegatingPasswordEncoder(); }
}
```

Notes: Spring Security 6 removed `WebSecurityConfigurerAdapter` (use a `SecurityFilterChain` bean), uses `authorizeHttpRequests` and `requestMatchers`, and rules are evaluated **in order, first match wins**, so put specific rules before `anyRequest()`.

## OAuth2 and JWT, properly

- **OAuth2** is a delegation framework; **OpenID Connect (OIDC)** adds login/identity on top. Roles: resource owner (user), client (your app), authorisation server (Keycloak, Okta, Entra ID) and resource server (your API).
- For SPAs and mobile apps use **Authorization Code flow with PKCE**. The legacy implicit flow and password grant are discouraged.
- As a **resource server**, Spring validates the JWT: **signature** (public keys from the issuer's JWKS endpoint), **expiry** (`exp`), **issuer** (`iss`) and **audience** (`aud`), then maps claims (`scope`, `roles`) to authorities. Configure with `spring.security.oauth2.resourceserver.jwt.issuer-uri`.
- Keep access tokens **short-lived** and use **refresh tokens** with rotation; plan revocation (short expiry, denylist, token introspection for opaque tokens).

## Method security

`@PreAuthorize("hasRole('ADMIN') or #userId == authentication.name")` on service methods enforces rules close to the data, in addition to URL rules (defence in depth). It is proxy-based, so the **self-invocation caveat applies** (see the proxies topic).

## CSRF, CORS and sessions

- **CSRF:** a malicious site makes the victim's browser send a request with their **cookies**. Defence: synchroniser tokens (Spring's default for session apps) or `SameSite` cookies. It is *not* needed for APIs that authenticate with a bearer token in the `Authorization` header.
- **CORS:** a browser rule about which *origins* may read responses. Configure allowed origins, methods and headers explicitly; never combine `*` with credentials. CORS is **not** a security control against non-browser clients.
- **Session fixation:** an attacker plants a known session id; Spring changes the session id on login by default.
- **Security headers:** HSTS, `X-Content-Type-Options`, frame options and CSP are set by default or configurable.

## Vulnerabilities to be able to name (OWASP Top 10 themes)

Broken access control (missing authorisation checks, IDOR: changing `/orders/42` to `/orders/43`), injection (SQL, command), cryptographic failures (weak hashing, plaintext secrets), security misconfiguration (exposed Actuator, default credentials), vulnerable dependencies, authentication failures (weak passwords, no rate limiting), SSRF, and logging sensitive data. Fixes: authorise **every** resource access by ownership, parameterised queries, BCrypt/Argon2, least privilege, dependency scanning, rate limiting and lockout.

## Testing security

`@WithMockUser(roles = "ADMIN")` for method/URL rules, `SecurityMockMvcRequestPostProcessors.jwt()` to simulate a token in `MockMvc`, and tests for the unhappy paths (no token gives 401, wrong role gives 403).

## Interview questions

````qa
Q: Explain how Spring Security processes a request.
A: A servlet filter delegates to FilterChainProxy, which selects a SecurityFilterChain by request matcher and runs its ordered filters. An authentication filter builds an Authentication from the request (credentials or a bearer token), the AuthenticationManager (ProviderManager) asks its AuthenticationProviders to authenticate it, and the result is stored in the thread-bound SecurityContextHolder. Later the AuthorizationFilter checks URL rules, and method security checks annotations, before the controller runs. Failures become 401 or 403 through ExceptionTranslationFilter.

Q: What is the difference between 401 and 403?
A: 401 means the caller is not authenticated (missing or invalid credentials); 403 means the caller is authenticated but lacks permission, or the request was rejected for reasons such as a missing CSRF token.

Q: How does JWT validation work in a Spring Boot resource server?
A: With the oauth2 resource server support, a bearer-token filter extracts the JWT, a decoder verifies the signature using the issuer's public keys (JWKS), checks expiry, issuer and audience, and converts claims such as scope or roles into authorities that the authorization rules use. No session or database lookup is needed.

Q: OAuth2 vs OpenID Connect?
A: OAuth2 is an authorization delegation framework that issues access tokens for APIs. OpenID Connect builds on it to add authentication, issuing an ID token that tells the client who the user is.

Q: Which OAuth2 flow should a single-page or mobile app use?
A: Authorization Code with PKCE, which avoids exposing tokens in URLs and protects the code exchange. The implicit and password grants are discouraged.

Q: When do you need CSRF protection and when can you disable it?
A: It is needed when authentication relies on browser-managed credentials such as cookies or sessions. For stateless APIs using a bearer token in a header, browsers do not attach it automatically, so CSRF protection can be disabled.

Q: What is CORS and is it a security feature for your API?
A: A browser mechanism that controls which origins may read cross-origin responses. It protects users' browsers, not your server, since any non-browser client ignores it, so you still need authentication and authorization.

Q: What is IDOR and how do you prevent it?
A: Insecure direct object reference: a user changes an identifier (such as an order id) to access someone else's data because the server did not check ownership. Prevent it by authorising every access against the authenticated principal (in the query or via method security) and not trusting client-supplied ids.

Q: How do you secure passwords?
A: Hash them with a slow adaptive algorithm (BCrypt, Argon2, PBKDF2) using a per-password salt through a PasswordEncoder, never store plaintext, rate limit logins and support secure reset flows.

Q: What changed in Spring Security 6?
A: WebSecurityConfigurerAdapter was removed in favour of SecurityFilterChain beans, `authorizeHttpRequests` and `requestMatchers` replaced older matchers, the lambda DSL is the norm, and method security uses `@EnableMethodSecurity`.
````

## Knowledge check

````quiz
Q: A logged-in user without the ADMIN role calls an admin URL. The response is:
- 401
+ 403
- 404
- 302 to login always
E: They are authenticated but not authorised.

Q: Which is a correct reason to disable CSRF protection?
- The API is public
+ The API is stateless and authenticated with a bearer token in the Authorization header
- Cookies are used for login
- CORS is enabled
E: CSRF abuses automatic cookie sending, which bearer headers avoid.

Q: In `authorizeHttpRequests`, which rule should come first?
- `anyRequest().authenticated()`
+ The most specific matchers, with `anyRequest()` last
- Order does not matter
- The permitAll rules always last
E: The first matching rule wins.
````

## Quick revision

- Filter chain, `AuthenticationManager` / `ProviderManager` / providers, `SecurityContextHolder` (ThreadLocal), `AuthorizationFilter`.
- 401 not authenticated, 403 not allowed. First matching rule wins.
- Resource server validates JWT signature, expiry, issuer, audience. Auth Code + PKCE for SPAs.
- CSRF for cookies, CORS is a browser rule, IDOR needs per-resource authorisation.
- **Trap:** treating CORS as an access-control mechanism.
