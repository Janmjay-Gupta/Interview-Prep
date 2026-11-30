---
id: aws-for-java-developers
title: AWS for a Java developer: scenario answers for "I have worked a little with AWS"
subject: architecture
group: delivery
order: 2
level: Core
frequency: medium
tags: aws, ec2, s3, rds, sqs, sns, lambda, iam, alb, cloudwatch, ecs, eks, secrets manager, auto scaling, multi-az, read replica, presigned url
summary: The AWS services a Java backend developer is expected to reason about, framed as scenarios (deploy a Spring Boot service, store files, decouple with queues, secure access), with the follow-up traps and an honest way to present limited experience.
---

## What it is and why it exists

The recruiter's list says "Cloud (optional)" and you plan to mention light AWS experience. That is fine **if you are precise**: name the few services you really touched, explain how they behaved, and show you understand how the others fit. Depth on three or four services beats a list of twenty.

## How to present limited experience

"I have used EC2 behind a load balancer, S3 for file storage and RDS for PostgreSQL, plus CloudWatch for logs. I haven't designed the whole infrastructure, but I understand how the pieces fit." Then be ready for one follow-up on each service you named, using the sections below.

## Scenario 1: run a Spring Boot service

```mermaid
flowchart LR
  U["Users"] --> R53["Route 53 (DNS)"]
  R53 --> ALB["Application Load Balancer<br/>health checks, TLS"]
  ALB --> A1["Instance / container A<br/>(private subnet)"]
  ALB --> A2["Instance / container B"]
  A1 --> DB[("RDS PostgreSQL<br/>Multi-AZ")]
  A2 --> DB
  A1 --> S3[("S3 bucket")]
  A1 --> CW["CloudWatch logs and metrics"]
  ASG["Auto Scaling group"] -. "scales instances by load" .-> A1
```

| Option | What it is | Choose when |
| --- | --- | --- |
| **EC2 + Auto Scaling + ALB** | Virtual machines you manage | Full control, lift-and-shift |
| **Elastic Beanstalk** | Managed platform on EC2 | Quick deploys of a JAR with less ops |
| **ECS (Fargate)** | Containers without managing servers | Container workloads, simpler than Kubernetes |
| **EKS** | Managed Kubernetes | You already standardise on Kubernetes |
| **Lambda** | Functions, pay per invocation | Event-driven, spiky, short tasks (watch Java cold starts) |

- **ALB health checks** point at your readiness endpoint (`/actuator/health/readiness`); unhealthy instances are taken out of rotation, and Auto Scaling replaces them.
- Put app servers in **private subnets**, the load balancer in public ones, and control traffic with **security groups** (stateful instance-level firewalls).
- Stateless services scale horizontally; keep sessions in a store (or use tokens), not in instance memory.

## Scenario 2: data and files

- **RDS:** managed relational database (PostgreSQL, MySQL, Oracle, SQL Server, Aurora). **Multi-AZ** = a synchronous standby in another availability zone for **high availability and automatic failover** (not for reads). **Read replicas** = asynchronous copies for **read scaling** (replication lag means reads can be stale). Backups and point-in-time recovery are built in.
- **S3:** object storage (files, backups, static assets), durable and effectively unlimited. Use **pre-signed URLs** so clients upload or download directly without your server proxying large files or exposing credentials. Control access with bucket policies and IAM, enable versioning and lifecycle rules.
- **DynamoDB:** managed key-value/document store for very high scale and low latency; design around access patterns, not joins.
- **ElastiCache (Redis):** caching, rate limiting, sessions.

## Scenario 3: decouple and scale with messaging

- **SQS:** managed queue; consumers pull, **at-least-once** delivery (so be idempotent), visibility timeout, **dead-letter queue** for poison messages. FIFO queues give ordering and deduplication.
- **SNS:** pub/sub fan-out to many subscribers (SQS queues, Lambda, email, HTTP). The common pattern is **SNS topic to several SQS queues**.
- **Kafka vs SQS:** Kafka is a replayable log with partitions and consumer groups (and **MSK** is the managed version); SQS is a simple managed work queue without replay.

## Scenario 4: security and configuration

- **IAM:** never put access keys in code. Give services **IAM roles** (EC2 instance profile, ECS task role) with **least-privilege policies**; the SDK picks up credentials automatically.
- **Secrets Manager / Parameter Store** for database passwords and config; rotate them. Combine with Spring Cloud AWS or environment injection.
- **Encryption:** TLS in transit (ACM certificates), KMS-managed keys at rest.
- **Networking:** VPC, subnets, route tables, NAT gateway for outbound access from private subnets, security groups and network ACLs.

## Scenario 5: observability

- **CloudWatch:** logs (use structured JSON logs with a correlation id), metrics (Micrometer can publish), alarms on error rate, latency and CPU, dashboards. **X-Ray** or OpenTelemetry for tracing.
- Alert on symptoms users feel (5xx rate, p99 latency, queue depth and age), not only CPU.

## Cost and reliability habits

Right-size instances, use auto scaling and spot instances for tolerant work, set S3 lifecycle rules, avoid cross-AZ chatter, run in at least **two availability zones**, back up and test restores, and tag resources for cost tracking.

## Interview questions

````qa
Q: Which AWS services are you familiar with and which have you used?
A: Answer with what you really used and how: for example EC2 behind an Application Load Balancer with health checks, S3 for file storage with pre-signed URLs, RDS PostgreSQL with automated backups, CloudWatch for logs and alarms and IAM roles for access. Say plainly what you have not designed yourself, and show you understand how the other services (SQS, SNS, Lambda, ECS/EKS) fit.

Q: How would you deploy a Spring Boot application on AWS?
A: Package it as a JAR or container and run it on EC2 with Auto Scaling, Elastic Beanstalk, ECS Fargate or EKS, behind an Application Load Balancer whose health checks use the readiness endpoint. Put it in private subnets, use an RDS database across two availability zones, inject secrets from Secrets Manager or Parameter Store, grant access through IAM roles and monitor with CloudWatch.

Q: RDS Multi-AZ vs read replicas?
A: Multi-AZ keeps a synchronous standby in another zone for high availability and automatic failover; it does not serve reads. Read replicas are asynchronous copies that scale reads but can lag and are promoted manually.

Q: How do you let users upload large files securely?
A: Generate a pre-signed S3 URL with a short expiry and limited permissions on the backend, and let the client upload directly to S3, so the application does not proxy the data or share credentials. Process the file afterwards through an S3 event.

Q: SQS vs SNS vs Kafka?
A: SQS is a managed queue where each message is consumed by one consumer, with at-least-once delivery and dead-letter queues. SNS is pub/sub that fans out one message to many subscribers. Kafka is a partitioned, replayable log with consumer groups; use SNS plus SQS for fan-out with independent queues, Kafka (or MSK) when you need replay and ordering per key at high throughput.

Q: How do you handle credentials on AWS?
A: Never hard-code or commit keys. Use IAM roles attached to the compute resource with least-privilege policies, store application secrets in Secrets Manager or Parameter Store, and rotate them.

Q: What does a load balancer health check do?
A: It periodically probes an endpoint on each target; targets that fail are removed from rotation and, with Auto Scaling, replaced, so traffic reaches only healthy instances. The check should reflect real readiness without depending on slow downstream services.

Q: How would you make an application highly available on AWS?
A: Run at least two instances across two availability zones behind a load balancer, use a Multi-AZ database, keep services stateless, automate health-based replacement with Auto Scaling, store state in managed services and test failover and restores.

Q: What are the challenges of running Java on Lambda?
A: Cold starts (JVM startup and class loading) increase latency; mitigate with smaller dependencies, provisioned concurrency, SnapStart where available or native images, and consider containers if the workload is steady.
````

## Knowledge check

````quiz
Q: Which gives automatic failover but does NOT help read scaling?
- RDS read replica
+ RDS Multi-AZ
- DynamoDB
- ElastiCache
E: Multi-AZ is a synchronous standby for availability; replicas scale reads.

Q: What is the safest way for an EC2 application to access S3?
- Hard-code access keys in `application.yml`
+ Attach an IAM role with a least-privilege policy
- Make the bucket public
- Share the root account key
E: Roles supply temporary credentials automatically.

Q: SQS delivers a message twice after a consumer crash. The consumer should be:
+ Idempotent
- Non-deterministic
- Synchronous
- Single-threaded
E: Standard queues are at-least-once.
````

## Quick revision

- App: ALB (health checks) to instances/containers in private subnets across two AZs, Auto Scaling, RDS Multi-AZ, S3, CloudWatch.
- Multi-AZ = availability; read replica = read scaling (lag). S3 pre-signed URLs for uploads.
- SQS (queue, DLQ, at-least-once), SNS (fan-out), Kafka/MSK (replayable log).
- IAM roles, Secrets Manager, least privilege, never hard-coded keys.
- **Trap:** listing many services you have not used.
