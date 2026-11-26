import MiniSearch from 'minisearch';
import { splitSections, stripMarkdown } from './blocks';
import { content as defaultContent } from './content';
import type { Content } from './types';
import { escapeRegExp, hashId } from './utils';

export type SearchKind = 'topic' | 'section' | 'question' | 'problem' | 'company';
export const KIND_ORDER: SearchKind[] = ['topic', 'section', 'question', 'problem', 'company'];
export const KIND_LABEL: Record<SearchKind, string> = {
  topic: 'Topics', section: 'In topics', question: 'Interview questions', problem: 'Coding problems', company: 'Company prep',
};

export interface SearchDoc {
  id: string;
  kind: SearchKind;
  title: string;
  text: string;
  tags: string;
  url: string;
  context: string;
  subject: string;
  company: string;
}

export interface SearchHit { doc: SearchDoc; score: number; terms: string[] }
export interface SearchOptions { kinds?: SearchKind[]; subject?: string; company?: string; limit?: number }
export interface Segment { text: string; hit: boolean }

export function buildDocs(content: Content): SearchDoc[] {
  const docs: SearchDoc[] = [];
  const subjectTitle = (id: string) => content.subjects.find((s) => s.id === id)?.title ?? id;

  for (const t of content.topics) {
    const ctx = `${subjectTitle(t.subject)}`;
    docs.push({ id: `topic:${t.id}`, kind: 'topic', title: t.title, text: t.summary, tags: t.tags.join(' '), url: `/topic/${t.id}`, context: ctx, subject: t.subject, company: '' });
    for (const s of splitSections(t.body)) {
      if (!s.heading) continue;
      docs.push({ id: `section:${t.id}#${s.slug}`, kind: 'section', title: s.heading, text: stripMarkdown(s.text), tags: t.tags.join(' '), url: `/topic/${t.id}?s=${s.slug}`, context: `${ctx} · ${t.title}`, subject: t.subject, company: '' });
    }
    for (const q of t.questions) {
      docs.push({ id: `question:${q.id}`, kind: 'question', title: q.q, text: stripMarkdown(q.a), tags: '', url: `/topic/${t.id}?s=q-${hashId(q.q)}`, context: `${ctx} · ${t.title}`, subject: t.subject, company: '' });
    }
  }
  for (const p of content.problems) {
    const text = stripMarkdown([p.sections['problem'], p.sections['approach'], p.sections['optimized solution']].filter(Boolean).join(' '));
    docs.push({ id: `problem:${p.id}`, kind: 'problem', title: p.title, text: `${p.summary} ${text}`, tags: [p.pattern, p.difficulty, ...p.tags, ...p.companies].join(' '), url: `/practice/${p.id}`, context: `${p.difficulty} · ${p.pattern}`, subject: '', company: p.companies.join(' ') });
  }
  for (const c of content.companies) {
    for (const page of c.pages) {
      docs.push({ id: `company:${c.id}:${page.id}`, kind: 'company', title: `${c.name}: ${page.title}`, text: stripMarkdown(page.body), tags: c.name, url: `/company/${c.id}/${page.id}`, context: c.name, subject: '', company: c.id });
      for (const q of page.questions) {
        docs.push({ id: `company-q:${q.id}`, kind: 'company', title: q.q, text: stripMarkdown(q.a), tags: c.name, url: `/company/${c.id}/${page.id}?s=q-${hashId(q.q)}`, context: `${c.name} · ${page.title}`, subject: '', company: c.id });
      }
    }
  }
  return docs;
}

/** Splits on punctuation, and also breaks camelCase compounds so `ConcurrentHashMap` matches "concurrent hashmap". */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const word of text.split(/[\s\-_.,;:!?()[\]{}"'`/\\|<>=+*#@&^%$~]+/)) {
    if (!word) continue;
    out.push(word);
    const parts = word.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g);
    if (parts && parts.length > 1) {
      out.push(...parts);
      for (let i = 0; i < parts.length - 1; i++) out.push(parts[i]! + parts[i + 1]!);
    }
  }
  return out;
}

export function createSearch(content: Content) {
  const docs = buildDocs(content);
  const byId = new Map(docs.map((d) => [d.id, d]));
  const index = new MiniSearch<SearchDoc>({
    fields: ['title', 'text', 'tags', 'context'],
    tokenize,
    storeFields: ['kind', 'subject', 'company'],
    searchOptions: { boost: { title: 4, tags: 2, context: 1.5 }, prefix: true, fuzzy: 0.18 },
  });
  index.addAll(docs);

  function search(query: string, opts: SearchOptions = {}): SearchHit[] {
    const q = query.trim();
    if (!q) return [];
    const filter = (r: { [k: string]: unknown }) =>
      (!opts.kinds || opts.kinds.includes(r.kind as SearchKind)) &&
      (!opts.subject || r.subject === opts.subject) &&
      (!opts.company || (typeof r.company === 'string' && r.company.split(' ').includes(opts.company)));
    let results = index.search(q, { combineWith: 'AND', filter });
    if (results.length === 0) results = index.search(q, { combineWith: 'OR', filter });
    return results.slice(0, opts.limit ?? 40).flatMap((r) => {
      const doc = byId.get(r.id as string);
      return doc ? [{ doc, score: r.score, terms: r.terms }] : [];
    });
  }
  return { search, size: docs.length };
}

let shared: ReturnType<typeof createSearch> | null = null;
export function getSearch() {
  shared ??= createSearch(defaultContent);
  return shared;
}

export function queryTokens(query: string): string[] {
  return query.toLowerCase().split(/[\s,.;:()]+/).filter((t) => t.length > 0);
}

export function highlightSegments(text: string, terms: string[]): Segment[] {
  const clean = [...new Set(terms.map((t) => t.trim()).filter(Boolean))];
  if (!clean.length) return [{ text, hit: false }];
  const re = new RegExp(`(${clean.sort((a, b) => b.length - a.length).map(escapeRegExp).join('|')})`, 'gi');
  return text.split(re).filter((p) => p !== '').map((p, i) => ({ text: p, hit: i % 2 === 1 }));
}

/** Short excerpt of `text` centred on the first matching term. */
export function makeSnippet(text: string, terms: string[], max = 150): string {
  const lower = text.toLowerCase();
  let at = -1;
  for (const t of terms) {
    const i = lower.indexOf(t.toLowerCase());
    if (i >= 0 && (at < 0 || i < at)) at = i;
  }
  if (at < 0) return text.length > max ? text.slice(0, max).trimEnd() + '…' : text;
  const start = Math.max(0, at - 40);
  const slice = text.slice(start, start + max).trim();
  return (start > 0 ? '…' : '') + slice + (start + max < text.length ? '…' : '');
}
