import { subjects as defaultSubjects } from '../content/meta';
import { extractBlocks, extractHeadings, parseQA, parseQuiz, readingMinutes, splitSections } from './blocks';
import { parseFrontmatter, splitList } from './frontmatter';
import type {
  Company, CompanyPage, Content, Difficulty, Frequency, IndexedQuestion, Problem, QAItem, QuizQuestion, SubjectMeta, Topic,
} from './types';
import { hashId } from './utils';

const asFrequency = (v: string | undefined): Frequency => (v === 'high' || v === 'low' ? v : 'medium');
const asDifficulty = (v: string | undefined): Difficulty => (v === 'easy' || v === 'hard' ? v : 'medium');
const baseName = (path: string) => (path.split('/').pop() ?? path).replace(/\.md$/, '');

export const REQUIRED_PROBLEM_SECTIONS = [
  'problem', 'examples', 'constraints', 'hints', 'approach', 'optimized solution', 'complexity', 'edge cases',
];

function qaFrom(body: string, scope: string): QAItem[] {
  return extractBlocks(body, 'qa').flatMap(parseQA).map((x) => ({ ...x, id: `${scope}:${hashId(x.q)}` }));
}

function quizFrom(body: string, scope: string): QuizQuestion[] {
  return extractBlocks(body, 'quiz').flatMap(parseQuiz).map((x) => ({ ...x, id: `${scope}:${hashId(x.prompt)}` }));
}

/** Pure builder: turns raw markdown files (path → text) into the typed content model. */
export function buildContent(files: Record<string, string>, subjects: SubjectMeta[] = defaultSubjects): Content {
  const errors: string[] = [];
  const topics: Topic[] = [];
  const problems: Problem[] = [];
  const companyPages = new Map<string, { name?: string; tagline?: string; pages: CompanyPage[] }>();
  const questionById = new Map<string, IndexedQuestion>();

  for (const [path, raw] of Object.entries(files)) {
    const { data, body } = parseFrontmatter(raw);
    const rel = path.replace(/^.*\/content\//, '');
    const [kind, folder] = rel.split('/');

    if (kind === 'topics') {
      const id = data.id ?? baseName(path);
      const subject = subjects.find((s) => s.id === data.subject);
      if (!data.title || !data.summary) errors.push(`${path}: missing title or summary`);
      if (!subject) { errors.push(`${path}: unknown subject "${data.subject}"`); continue; }
      if (!subject.groups.some((g) => g.id === data.group)) { errors.push(`${path}: unknown group "${data.group}" in ${subject.id}`); continue; }
      const questions = qaFrom(body, id);
      const quiz = quizFrom(body, id);
      topics.push({
        kind: 'topic', id, subject: subject.id, group: data.group ?? '', title: data.title ?? id, summary: data.summary ?? '',
        order: Number(data.order ?? 100), level: data.level ?? 'Core', frequency: asFrequency(data.frequency),
        tags: splitList(data.tags), body, headings: extractHeadings(body), minutes: readingMinutes(body), questions, quiz,
      });
      const ctx = subject.title;
      for (const q of questions) questionById.set(q.id, { id: q.id, q: q.q, a: q.a, url: `/topic/${id}?s=q-${q.id.split(':').pop()}`, context: `${ctx} · ${data.title ?? id}` });
    } else if (kind === 'problems') {
      const id = data.id ?? baseName(path);
      const sections: Record<string, string> = {};
      for (const s of splitSections(body)) if (s.heading) sections[s.heading.toLowerCase()] = s.text;
      for (const req of REQUIRED_PROBLEM_SECTIONS) if (!sections[req]) errors.push(`${path}: missing section "${req}"`);
      problems.push({
        kind: 'problem', id, title: data.title ?? id, difficulty: asDifficulty(data.difficulty), pattern: data.pattern ?? 'General',
        frequency: asFrequency(data.frequency), companies: splitList(data.companies), tags: splitList(data.tags),
        summary: data.summary ?? '', sections,
      });
    } else if (kind === 'companies' && folder) {
      const entry = companyPages.get(folder) ?? { pages: [] };
      if (data.company) entry.name = data.company;
      if (data.tagline) entry.tagline = data.tagline;
      const pageId = data.page ?? baseName(path);
      const scope = `company:${folder}:${pageId}`;
      const questions = qaFrom(body, scope);
      entry.pages.push({ id: pageId, title: data.title ?? pageId, order: Number(data.order ?? 100), body, headings: extractHeadings(body), questions });
      companyPages.set(folder, entry);
      for (const q of questions) questionById.set(q.id, { id: q.id, q: q.q, a: q.a, url: `/company/${folder}/${pageId}?s=q-${q.id.split(':').pop()}`, context: `${entry.name ?? folder} · ${data.title ?? pageId}` });
    }
  }

  const subjectOrder = new Map(subjects.map((s, i) => [s.id, i]));
  const groupOrder = (t: Topic) => subjects.find((s) => s.id === t.subject)?.groups.findIndex((g) => g.id === t.group) ?? 0;
  topics.sort((a, b) =>
    (subjectOrder.get(a.subject) ?? 0) - (subjectOrder.get(b.subject) ?? 0) || groupOrder(a) - groupOrder(b) || a.order - b.order || a.title.localeCompare(b.title));

  const seen = new Set<string>();
  for (const t of topics) { if (seen.has(t.id)) errors.push(`duplicate topic id "${t.id}"`); seen.add(t.id); }

  const freqRank = { high: 0, medium: 1, low: 2 } as const;
  const diffRank = { easy: 0, medium: 1, hard: 2 } as const;
  problems.sort((a, b) => diffRank[a.difficulty] - diffRank[b.difficulty] || freqRank[a.frequency] - freqRank[b.frequency] || a.title.localeCompare(b.title));

  const companies: Company[] = [...companyPages.entries()]
    .map(([id, c]) => ({ id, name: c.name ?? id, tagline: c.tagline ?? '', pages: c.pages.sort((a, b) => a.order - b.order) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    subjects, topics, topicById: new Map(topics.map((t) => [t.id, t])),
    problems, problemById: new Map(problems.map((p) => [p.id, p])),
    companies, companyById: new Map(companies.map((c) => [c.id, c])), questionById, errors,
  };
}

const rawFiles = import.meta.glob('/src/content/**/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const content: Content = buildContent(rawFiles);

if (import.meta.env.DEV && content.errors.length) console.warn('[content] problems found:\n' + content.errors.join('\n'));

export function topicsOf(subjectId: string): Topic[] {
  return content.topics.filter((t) => t.subject === subjectId);
}

export function adjacentTopics(topic: Topic): { prev?: Topic; next?: Topic } {
  const list = topicsOf(topic.subject);
  const i = list.findIndex((t) => t.id === topic.id);
  return { prev: list[i - 1], next: list[i + 1] };
}

export function adjacentProblems(id: string): { prev?: Problem; next?: Problem } {
  const i = content.problems.findIndex((p) => p.id === id);
  return { prev: content.problems[i - 1], next: content.problems[i + 1] };
}
