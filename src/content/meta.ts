import type { SubjectMeta } from '../lib/types';

/**
 * Subjects and their groups. Topic files declare `subject:` and `group:` in front-matter
 * using the ids below. To add a subject, add an entry here and drop markdown files in
 * `src/content/topics/<subject>/`.
 */
export const subjects: SubjectMeta[] = [
  {
    id: 'java', title: 'Java', icon: 'coffee',
    description: 'Collections, streams, concurrency, JVM memory and modern Java, taught down to the mechanism.',
    groups: [
      { id: 'collections', title: 'Collections and hashing' },
      { id: 'functional', title: 'Lambdas and streams' },
      { id: 'concurrency', title: 'Concurrency' },
      { id: 'jvm', title: 'JVM and memory' },
      { id: 'modern', title: 'Modern Java' },
      { id: 'oop', title: 'OOP and design' },
    ],
  },
  {
    id: 'spring', title: 'Spring Boot', icon: 'leaf',
    description: 'Container internals, proxies, transactions, JPA, auto-configuration and testing.',
    groups: [
      { id: 'core', title: 'Spring core' },
      { id: 'boot', title: 'Spring Boot' },
      { id: 'data', title: 'Transactions and data' },
      { id: 'quality', title: 'Testing and security' },
    ],
  },
  {
    id: 'architecture', title: 'Microservices', icon: 'network',
    description: 'Resilience, distributed consistency, Kafka and delivery. Built around failure modes.',
    groups: [
      { id: 'fundamentals', title: 'Fundamentals' },
      { id: 'resilience', title: 'Resilience' },
      { id: 'distributed', title: 'Distributed data' },
      { id: 'delivery', title: 'Delivery and cloud' },
    ],
  },
  {
    id: 'sql', title: 'SQL and databases', icon: 'database',
    description: 'Window functions, how indexes work inside, query tuning and transaction isolation, with queries verified on a real engine.',
    groups: [
      { id: 'querying', title: 'Writing queries' },
      { id: 'internals', title: 'Indexes and performance' },
      { id: 'transactions', title: 'Transactions' },
    ],
  },
  {
    id: 'angular', title: 'Angular', icon: 'triangle',
    description: 'The minimum viable depth for a backend-leaning full-stack interview.',
    groups: [{ id: 'core', title: 'Angular essentials' }],
  },
  {
    id: 'ai', title: 'AI tools for developers', icon: 'sparkles',
    description: 'LLMs, RAG, integrating AI agents into an application, and how to verify AI-generated code.',
    groups: [
      { id: 'foundations', title: 'Foundations' },
      { id: 'applied', title: 'Applied' },
    ],
  },
  {
    id: 'design', title: 'System design (Round 3)', icon: 'blocks',
    description: 'Design choices, live design scenarios with failure follow-ups, and code review.',
    groups: [
      { id: 'approach', title: 'Approach' },
      { id: 'scenarios', title: 'Scenarios' },
      { id: 'review', title: 'Code review' },
    ],
  },
  {
    id: 'career', title: 'Project and behavioural', icon: 'briefcase',
    description: 'Explain your project with evidence, and handle managerial questions with structure.',
    groups: [
      { id: 'project', title: 'Your project' },
      { id: 'behavioural', title: 'Behavioural' },
    ],
  },
];
