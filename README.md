# Interview Prep Platform

A single-page learning app for Java full-stack interview preparation (5 to 6 years of experience), built around an EPAM-focused plan. It teaches topics from fundamentals to internals and failure modes, includes interview questions, quizzes, coding problems with hidden hints and solutions, and an extensible company-preparation module. Progress is stored in the browser (LocalStorage); there is no backend.

## Requirements

- Node.js 22.12 or newer (`node -v`)
- Optional, only for `npm run verify:java`: a JDK 21+ with the `java` launcher on PATH

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

Production build and local preview:

```bash
npm run build
npm run preview    # serves ./dist, then open the printed URL
```

The built site is static (hash-based routing, relative asset paths), so `dist/` can be served by any static host. Open it through a web server, not by double-clicking `index.html`: browsers block module scripts on `file://` URLs.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm run typecheck` | Strict TypeScript project build (`tsc -b`) |
| `npm run lint` | ESLint (typescript-eslint, react-hooks, react-refresh) |
| `npm test` | Vitest: parsers, storage hardening, search, content integrity (including Mermaid syntax), UI flows |
| `npm run build` | Type-check, then production build |
| `npm run verify` | typecheck + lint + test + build |
| `npm run verify:java` | Compiles and runs every Java block marked `run` and compares it with its `output` block |

## What is inside

- **Subjects and topics** (`src/content/topics/<subject>/*.md`): Java, Spring Boot, Microservices, Angular, System design (Round 3), Project and behavioural. Each topic follows: what and why, fundamentals, internal working, diagrams, runnable code, real-world use, interview questions with follow-ups, knowledge check, quick revision.
- **Coding practice** (`src/content/problems/*.md`): problems with statement, examples, constraints, progressive hints, approach, brute force, optimized solution, complexity and edge cases. Hints and solutions stay hidden until opened.
- **Company preparation** (`src/content/companies/<company>/*.md`): EPAM is included. Pages are tabs; coding problems tagged with the company appear automatically.
- **Dashboard**: overall and per-subject progress, continue learning, recent topics, revision queue, weak areas, bookmarks.
- **Search**: Ctrl/Cmd+K across topics, sections, questions, problems and company pages, with category filters, highlighted matches, keyboard navigation, and contextual search boxes inside subjects, coding practice and company pages.
- **Themes**: light, dark and system, remembered across sessions.

## Adding content (no code changes needed)

New files are discovered automatically and indexed for search.

### A topic

Create `src/content/topics/<subject>/my-topic.md`:

```markdown
---
id: my-topic
title: My topic
subject: java            # must match an id in src/content/meta.ts
group: collections       # must match a group id of that subject
order: 5
level: Core
frequency: high          # high | medium | low
tags: comma, separated
summary: One or two sentences shown in cards and search.
---

## What it is and why it exists
...
```

Special fenced blocks inside Markdown:

- ` ```java title="Demo.java" run ` : syntax-highlighted code. `run` tells `verify:java` to compile and run it. Add `highlight="3,5-7"` to emphasise lines and `nolines` to hide line numbers. Follow it with an ` ```output ` block to show and verify the expected output.
- ` ```mermaid ` : a diagram (rendered lazily, theme aware).
- ` ```widget ` with `monitor-lock` or `hashmap` as the body: an interactive demo (`src/widgets`).
- Interview questions (use a four-backtick fence so answers may contain code):

  ````
  ````qa
  Q: The question?
  A: The answer, in Markdown.
  ````
  ````
- Quizzes (`+` marks the correct option, `-` a wrong one, `E:` explains):

  ````
  ````quiz
  Q: Which is right?
  - wrong
  + right
  E: Why.
  ````
  ````
- Callouts: `> [!TIP]`, `> [!WHY]`, `> [!WARNING]`, `> [!TRAP]`, `> [!NOTE]`.
- Task lists (`- [ ] item`) become checkboxes that persist.

To add a subject, add an entry (with groups) to `src/content/meta.ts` and drop topic files in a matching folder.

### A coding problem

Create `src/content/problems/my-problem.md` with front-matter (`id`, `title`, `difficulty`, `pattern`, `frequency`, `companies`, `tags`, `summary`) and these `##` sections: Problem, Examples, Constraints, Hints (numbered list), Approach, Brute force (optional), Optimized solution, Complexity, Edge cases. The content tests fail if a required section is missing.

### A company

Create `src/content/companies/<company-id>/overview.md` (with `company:` and `tagline:` in front-matter) plus any other pages (`page:`, `title:`, `order:`). Tag problems with `companies: <company-id>`.

## Architecture

```
src/
  content/          Markdown content and subject metadata (no app logic)
  lib/              Pure logic: front-matter and block parsers, content builder, search index,
                    persisted store with validation, progress selectors, theme hook
  components/       Shell, sidebar, search palette, UI primitives
    markdown/       Renderer and learning blocks: code, callouts, Q&A, quiz, Mermaid, widgets
  pages/            Route components
  widgets/          Interactive demos (lazy loaded)
  test/             Vitest suites
scripts/verify-java.mjs
```

Notes:

- Content is loaded at build time with `import.meta.glob`, parsed into a typed model by `buildContent` (pure and unit-tested), and indexed with MiniSearch. The tokenizer splits camelCase, so "concurrent hashmap" finds `ConcurrentHashMap`.
- State lives in one validated LocalStorage object (`prep-platform:v1`). Corrupt or partial data is discarded field by field instead of crashing the app. Changes sync across tabs.
- Mermaid and the interactive widgets are code-split and load only when a page needs them.
- Routing uses `HashRouter`, so deep links work on any static host.
- Reduced-motion preferences are respected, focus styles are visible, and dialogs and controls have keyboard support and ARIA labels.

## Dependency versions

Pinned to the latest stable releases that are mutually compatible when this was built: React 19.3, Vite 8.4, Tailwind CSS 4.3, react-router 8.5, Vitest 5.1, ESLint 10.15, typescript-eslint 8.74.

**TypeScript is pinned to 6.0.3 on purpose.** TypeScript 7.0 is released, but `typescript-eslint` 8.74 declares support only for TypeScript below 6.1, so using 7.x would break linting. Upgrade both together when typescript-eslint adds 7.x support.

## Honest limits

- The UI was verified with type-checking, linting, a production build and 55+ automated tests in jsdom. It was **not** opened in a real browser during development, so check layout, spacing and dark-mode contrast yourself and tweak the design tokens in `src/styles/index.css` if anything looks off.
- Every Java block marked `run` was compiled and executed on JDK 21 and its output matches. Spring, Kafka, Angular and Docker snippets are illustrative and were **not** compiled or run.
- Interview material comes from the plan and public candidate reports and is labelled as reported, not official. Version-specific claims (for example Java 22 to 25, Angular zoneless and signals status, Spring Boot defaults) should be confirmed against official release notes before you rely on them in an interview.

## Deploying to GitHub Pages

A workflow is included at `.github/workflows/deploy.yml`. It type-checks, lints, tests, builds and publishes `dist/` on every push to `main`.

1. Create a new repository on GitHub (for example `interview-prep`) and push this project to the `main` branch. `node_modules/` and `dist/` are already git-ignored.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push (or run the workflow from the **Actions** tab). When it finishes, the site is at `https://<your-username>.github.io/<repo-name>/`.

No extra configuration is needed: asset paths are relative (`base: './'`) and routing is hash-based, so the app works under a `/<repo-name>/` sub-path. Your progress is stored in each browser's LocalStorage, so it does not sync between devices and is not stored on GitHub.
