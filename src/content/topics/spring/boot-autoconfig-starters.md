---
id: boot-autoconfig-starters
title: Spring Boot internals: starters, auto-configuration, versions and profiles
subject: spring
group: boot
order: 1
level: Core
frequency: high
tags: spring boot, starter, auto-configuration, conditionalonclass, bom, dependency management, profiles, configurationproperties, application.yml, embedded tomcat
summary: What a starter really is, how auto-configuration decides which beans to create, how Boot picks dependency versions, and how configuration and profiles are resolved.
---

## What it is and why it exists

Plain Spring needs you to declare the datasource, JSON converter, web server config and so on. Boot's promise is **convention over configuration**: put the right libraries on the classpath and sensible beans appear automatically, which you can override at any point.

## Starters: curated dependency bundles

A **starter** (`spring-boot-starter-web`, `-data-jpa`, `-security`, `-test`) is just a POM that pulls in a compatible set of libraries (Tomcat, Spring MVC, Jackson for the web starter). It contains little or no code. Two benefits: you do not hunt for compatible versions, and **its presence on the classpath is the signal that triggers auto-configuration**.

## How Boot picks dependency versions

Your `pom.xml` usually lists no version for Spring, Jackson, Hibernate or Tomcat. They come from a **BOM** (bill of materials): `spring-boot-dependencies`, imported through the `spring-boot-starter-parent` parent POM (or the `io.spring.dependency-management` Gradle plugin / `platform(...)`). Its `dependencyManagement` section pins one tested version per library.

- To override one version: set the documented property (for example `<jackson-bom.version>`) in your POM.
- Overriding one library can break binary compatibility with the rest of the BOM, so check the Boot release notes. Run `mvn dependency:tree` to see what really resolved.
- Boot 3 requires **Java 17+** and **Jakarta EE** packages (`jakarta.persistence`, `jakarta.servlet`) instead of `javax.*`.

## Internal working: auto-configuration

```mermaid
flowchart TD
  A["@SpringBootApplication<br/>= @Configuration + @ComponentScan + @EnableAutoConfiguration"] --> B["AutoConfigurationImportSelector reads<br/>META-INF/spring/...AutoConfiguration.imports from every jar"]
  B --> C["Each candidate auto-configuration class is evaluated"]
  C --> D{"@Conditional checks pass?<br/>OnClass, OnMissingBean, OnProperty..."}
  D -- "yes" --> E["Its @Bean methods register beans"]
  D -- "no" --> F["Skipped"]
  E --> G["Your own beans win: OnMissingBean backs off"]
```

1. `@EnableAutoConfiguration` imports every class listed in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` found in jars on the classpath (older Boot used `spring.factories`; Boot 3 uses the `.imports` file).
2. Each auto-configuration is guarded by **conditions**:
   - `@ConditionalOnClass(DataSource.class)`: only if a class is present (the starter put it there).
   - `@ConditionalOnMissingBean(DataSource.class)`: **only if you have not defined your own**. This is the "your config wins" rule.
   - `@ConditionalOnProperty("spring.cache.type")`, `@ConditionalOnWebApplication`, ...
3. That is the whole trick: classpath plus properties plus "is there already a bean?" decide what gets created.

**Debugging:** run with `--debug` (or `debug=true`) to print the *conditions evaluation report* of positive and negative matches, or use the Actuator `conditions` endpoint. Use `exclude` on `@SpringBootApplication` to switch one off.

```java
@AutoConfiguration
@ConditionalOnClass(Jedis.class)
@EnableConfigurationProperties(AcmeProperties.class)
public class AcmeClientAutoConfiguration {
    @Bean
    @ConditionalOnMissingBean                    // back off if the app defines its own AcmeClient
    AcmeClient acmeClient(AcmeProperties props) { return new AcmeClient(props.getUrl()); }
}
```

## Externalised configuration and profiles

Properties come from many sources, highest priority first (simplified): **command-line arguments**, JVM system properties, **environment variables**, profile-specific files (`application-prod.yml`), `application.yml`, then defaults. Environment variables use relaxed binding (`SPRING_DATASOURCE_URL` sets `spring.datasource.url`), which is how containers and Kubernetes override config without rebuilding the image.

- **Profiles** (`spring.profiles.active=prod`) select profile-specific config files and `@Profile("prod")` beans. Keep **secrets out of the repo**: inject through env vars, a vault or Kubernetes secrets.
- **`@ConfigurationProperties(prefix = "acme")`** binds a whole property tree to a typed, validated class; prefer it to scattering `@Value` strings.
- **Embedded server:** the web starter bundles Tomcat; the jar runs with `java -jar` and no external server. Swap with `spring-boot-starter-jetty` after excluding Tomcat.

## Startup flow (`SpringApplication.run`)

Create the context, prepare the `Environment` (properties and profiles), refresh the context (scan, auto-configure, create beans), start the embedded server, then call `ApplicationRunner`/`CommandLineRunner` beans and publish `ApplicationReadyEvent`.

## Real-world usage

- **Company starters:** an internal `acme-logging-starter` that configures structured logging, a correlation-id filter and metrics for every service.
- **Overriding a default:** define your own `ObjectMapper` bean (Jackson's auto-config backs off) or customise it through a `Jackson2ObjectMapperBuilderCustomizer` to keep the other defaults.
- **Slow startup:** use `--debug`, lazy initialisation, and trimming unused starters; each starter can bring auto-configs and beans.

## Interview questions

````qa
Q: What is the difference between Spring and Spring Boot?
A: Spring is the underlying IoC/DI framework and module set. Boot adds starters, auto-configuration, an embedded web server, externalised configuration and production tooling (Actuator), so you can run a working service with minimal setup. It is built on Spring, not an alternative.

Q: What are Spring Boot starters?
A: Dependency descriptors (POMs) that bundle the libraries needed for a feature in compatible versions, for example `spring-boot-starter-web` for Tomcat, MVC and Jackson. Their presence on the classpath also activates the matching auto-configuration.

Q: How does auto-configuration work?
A: `@EnableAutoConfiguration` loads the auto-configuration classes listed in `META-INF/spring/...AutoConfiguration.imports` from all jars. Each class is guarded by conditions such as `@ConditionalOnClass`, `@ConditionalOnMissingBean` and `@ConditionalOnProperty`, so beans are created only when the classpath and properties match and you have not defined your own.

Q: How does Spring Boot know which version of a dependency to use?
A: Through the BOM: `spring-boot-dependencies`, imported by `spring-boot-starter-parent` (or the dependency-management plugin), pins tested versions of Spring modules and common third-party libraries, so most dependencies are declared without versions. You can override a version with its property, with care.

Q: How do you override an auto-configured bean?
A: Define your own bean of that type. Most auto-configured beans use `@ConditionalOnMissingBean`, so they back off. Alternatively, exclude the auto-configuration or tweak behaviour via properties or customiser beans.

Q: How would you find out why a bean was or was not auto-configured?
A: Start with `--debug` to print the condition evaluation report, or use the Actuator `/actuator/conditions` endpoint (and `/beans`) to see the matched and unmatched conditions for each auto-configuration.

Q: What does @SpringBootApplication combine?
A: `@SpringBootConfiguration` (a `@Configuration`), `@EnableAutoConfiguration` and `@ComponentScan` of the application class's package and sub-packages. That is why the main class should sit in the root package.

Q: How do profiles work and how do you handle environment-specific config?
A: Activate with `spring.profiles.active`. Spring loads `application.yml` plus `application-{profile}.yml` and registers `@Profile` beans. Secrets and per-environment values should come from environment variables or a secret store, which override files by precedence.

Q: @Value vs @ConfigurationProperties?
A: `@Value` injects a single property expression. `@ConfigurationProperties` binds a prefixed group into a typed class with relaxed binding, validation and IDE metadata, and is better for anything beyond one or two values.

Q: How do you change the embedded server or its port?
A: `server.port` for the port; swap Tomcat for Jetty or Undertow by excluding `spring-boot-starter-tomcat` and adding the other starter. Tune threads and timeouts in `server.*` properties.
````

## Knowledge check

````quiz
Q: Why does defining your own `DataSource` bean stop Boot from creating its own?
- Spring forbids two DataSources
+ The auto-configuration is annotated with `@ConditionalOnMissingBean`
- Boot reads your POM
- Starters are removed when beans exist
E: Auto-configurations back off when a user bean of that type exists.

Q: Where does Boot 3 list its auto-configuration classes?
- `spring.xml`
- `application.yml`
+ `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`
- `web.xml`
E: Boot 3 reads the `.imports` file; `spring.factories` is no longer used for this.

Q: Which source of a property wins?
- `application.yml`
- `application-prod.yml`
+ A command-line argument
- A `@Value` default
E: Command-line arguments are at the top of the precedence order.
````

## Quick revision

- Starter = curated dependencies; presence on the classpath triggers auto-config.
- Auto-config = `.imports` list + `@Conditional...`; `OnMissingBean` means your bean wins.
- Versions from the BOM (`spring-boot-starter-parent`).
- Config precedence: CLI > system props > env vars > profile files > defaults. Debug with `--debug`.
- **Trap:** "Boot is a different framework from Spring" is wrong.
