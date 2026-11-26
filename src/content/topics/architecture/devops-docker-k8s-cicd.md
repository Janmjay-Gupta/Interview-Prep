---
id: devops-docker-k8s-cicd
title: Docker, Kubernetes, CI/CD and AWS basics
subject: architecture
group: delivery
order: 1
level: Core
frequency: medium
tags: docker, kubernetes, ci/cd, pipeline, deployment, canary, blue-green, feature flags, aws, ec2, s3, rds, load balancer, rolling update
summary: The practical level interviewers expect: how images and containers work, the Kubernetes objects you must name, a credible CI/CD pipeline, safe deployment strategies including feature-flag rollouts, and the AWS services to talk about honestly.
---

## Docker

An **image** is a read-only, layered filesystem plus start command; a **container** is a running instance isolated using Linux namespaces and cgroups (not a VM: it shares the host kernel, so it starts in milliseconds).

```dockerfile
# Multi-stage build: build with a full JDK, ship only a small JRE image
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN ./mvnw -q package -DskipTests

FROM eclipse-temurin:21-jre
RUN useradd -r app
# do not run as root:
USER app
COPY --from=build /app/target/app.jar /app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=70", "-jar", "/app.jar"]
```

- **Layers are cached:** put rarely changing steps (dependencies) before frequently changing ones (source) to speed rebuilds.
- Keep images small and scanned, pin versions, use `.dockerignore`, never bake secrets into an image.
- Container memory limits and the JVM: see the OOM topic (`MaxRAMPercentage`).

## Kubernetes objects to name

| Object | Purpose |
| --- | --- |
| **Pod** | Smallest unit: one or more containers sharing network and storage |
| **Deployment** | Declares desired replicas and manages **rolling updates** and rollback via ReplicaSets |
| **Service** | Stable virtual IP and DNS name that load-balances across matching Pods |
| **Ingress** | HTTP routing into the cluster (host/path rules, TLS) |
| **ConfigMap / Secret** | Non-secret config / sensitive values injected as env vars or files |
| **HPA** | Horizontal Pod Autoscaler: scale replicas on CPU, memory or custom metrics |
| **Probes** | `liveness` (restart if broken), `readiness` (receive traffic only when ready), `startup` |

Rolling update: new Pods start, pass **readiness**, then old Pods terminate, so users see no downtime. Set resource **requests and limits**, use graceful shutdown (`server.shutdown=graceful`) so in-flight requests finish.

## CI/CD pipeline you can describe

```mermaid
flowchart LR
  A["Commit / PR"] --> B["Build + unit tests"]
  B --> C["Static analysis<br/>+ dependency scan"]
  C --> D["Integration tests<br/>(Testcontainers)"]
  D --> E["Build image, push to registry"]
  E --> F["Deploy to test"]
  F --> G["Smoke / contract tests"]
  G --> H["Approval, deploy to prod<br/>rolling or canary"]
  H --> I["Health checks, auto rollback"]
```

CI (continuous integration) = every change is built and tested automatically. CD = every passing build is deliverable (continuous delivery) or deployed automatically (continuous deployment). Tools: Jenkins, GitHub Actions, GitLab CI, Azure DevOps. **Be ready to describe your own pipeline concretely**: stages, quality gates (coverage, Sonar), artefact storage, environments and who approves.

## Deployment strategies and feature rollout

- **Rolling:** replace instances gradually. Default; old and new versions run together briefly, so keep changes backward compatible.
- **Blue-green:** run old (blue) and new (green) side by side, switch traffic at once; instant rollback by switching back; needs double capacity.
- **Canary:** send a small percentage of traffic to the new version, watch error rate and latency, then increase.
- **Feature flags:** ship code **dark** and enable it per user segment at runtime (Unleash, LaunchDarkly, Togglz, or a simple config table).

**Scenario: release a feature only to VIP users when you cannot roll back quickly.** Deploy with the feature off, make schema changes **backward compatible** (expand, then migrate, then contract), enable the flag for a VIP segment (or a small percentage), monitor, and widen gradually. The **flag is the kill switch**, so turning it off is an instant rollback without a redeploy. Costs: flag debt (remove old flags), testing both paths, and ensuring the flag decision is consistent per user.

## AWS: say what you have actually used

| Service | One-line role |
| --- | --- |
| **EC2** | Virtual machines |
| **ELB / ALB** | Load balancer across instances, health checks |
| **Auto Scaling** | Add or remove EC2 instances by load |
| **S3** | Object storage (files, backups, static assets) |
| **RDS** | Managed relational databases (backups, Multi-AZ failover, read replicas) |
| **SQS / SNS** | Queues / pub-sub notifications |
| **Lambda** | Serverless functions |
| **IAM** | Users, roles, least-privilege permissions |
| **CloudWatch** | Logs, metrics, alarms |
| **EKS** | Managed Kubernetes |

> [!TIP]
> If you used only some of these, say exactly which and how. Interviewers probe depth: "How did the ALB health check work? What happened when an instance failed?" Honest, concrete answers beat a long list.

## Interview questions

````qa
Q: Explain what you know about Docker and Kubernetes.
A: Docker packages an application and its dependencies into a layered image that runs as an isolated container sharing the host kernel. Kubernetes orchestrates containers across a cluster: Deployments keep the desired number of Pods running and perform rolling updates, Services provide stable networking and load balancing, ConfigMaps and Secrets inject configuration, HPA autoscales, and liveness/readiness probes drive restarts and traffic routing.

Q: Container vs virtual machine?
A: A VM virtualises hardware and runs a full guest OS, so it is heavier and slower to start. A container isolates processes using kernel namespaces and cgroups and shares the host kernel, so it is lightweight and starts in milliseconds, with weaker isolation than a VM.

Q: Explain your project's CI/CD pipeline.
A: Walk through concrete stages: trigger on commit or PR, build and unit tests, static analysis and dependency scanning, integration tests, image build and push, deployment to test with smoke tests, manual or automated promotion, rolling or canary deployment to production with health checks and automatic rollback. Mention the tools, quality gates and environments you actually used.

Q: How do you deploy a feature to only a set of VIP users when you cannot quickly roll back?
A: Use feature flags: deploy the code disabled, keep database changes backward compatible, enable the flag for a VIP segment or small percentage, monitor, and widen gradually. Disabling the flag is the immediate rollback. Combine with a canary deployment for infrastructure-level risk.

Q: Rolling vs blue-green vs canary?
A: Rolling replaces instances gradually with no extra capacity. Blue-green runs two full environments and switches traffic for instant rollback at double the cost. Canary exposes a small share of traffic to the new version first to detect problems early.

Q: What is the difference between a liveness and a readiness probe?
A: Liveness decides whether to restart a container; readiness decides whether it should receive traffic. A failing readiness probe removes the Pod from the Service endpoints without restarting it.

Q: What does a Kubernetes Deployment do?
A: It declares the desired state (image, replicas, update strategy) and manages ReplicaSets to reach it, supporting rolling updates, rollbacks and scaling.

Q: Which AWS services have you used and how?
A: Answer only from experience, for example EC2 behind an ALB with Auto Scaling, S3 for artefacts, RDS for PostgreSQL with Multi-AZ, SQS for decoupling, CloudWatch for logs and alarms, IAM roles for least-privilege access. Be ready to explain failure and scaling behaviour of each.
````

## Knowledge check

````quiz
Q: Why put dependency installation before copying source code in a Dockerfile?
- It makes the image smaller
+ Docker caches layers, so unchanged dependency layers are reused on rebuilds
- It is required by Docker
- It speeds up runtime
E: A source change then only invalidates later layers.

Q: What gives you an instant rollback for a feature without redeploying?
- A rolling update
+ Turning off its feature flag
- Rebuilding the image
- Scaling to zero
E: The flag is evaluated at runtime.

Q: A pod fails its readiness probe. What happens?
- It is restarted
+ It stops receiving traffic until it passes again
- It is deleted permanently
- The Deployment is rolled back
E: Readiness gates traffic; liveness triggers restarts.
````

## Quick revision

- Image (layers, cached) vs container (isolated process, shared kernel). Multi-stage builds, non-root.
- K8s: Pod, Deployment, Service, Ingress, ConfigMap/Secret, HPA, probes.
- Pipeline: build, test, scan, image, deploy, smoke, promote, health check, rollback.
- Rolling / blue-green / canary; feature flags are the kill switch for risky releases.
- **Trap:** listing AWS services you have not used.
