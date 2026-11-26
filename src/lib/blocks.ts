import type { Heading, QuizQuestion } from './types';
import { slugify } from './utils';

const FENCE_OPEN = /^(`{3,}|~{3,})/;

/** Extract the bodies of fenced blocks of a given language (supports 4-backtick outer fences). */
export function extractBlocks(body: string, lang: string): string[] {
  const re = new RegExp('^(`{3,})' + lang + '[^\\n]*\\n([\\s\\S]*?)\\n\\1[ \\t]*$', 'gm');
  const out: string[] = [];
  for (const m of body.matchAll(re)) out.push(m[2] ?? '');
  return out;
}

export function parseQA(code: string): { q: string; a: string }[] {
  const items: { q: string[]; a: string[]; inA: boolean }[] = [];
  let cur: { q: string[]; a: string[]; inA: boolean } | null = null;
  for (const line of code.split('\n')) {
    if (/^Q:\s?/.test(line)) {
      cur = { q: [line.replace(/^Q:\s?/, '')], a: [], inA: false };
      items.push(cur);
    } else if (cur && !cur.inA && /^A:\s?/.test(line)) {
      cur.inA = true;
      cur.a.push(line.replace(/^A:\s?/, ''));
    } else if (cur) {
      (cur.inA ? cur.a : cur.q).push(line);
    }
  }
  return items
    .map((i) => ({ q: i.q.join(' ').trim(), a: i.a.join('\n').trim() }))
    .filter((i) => i.q && i.a);
}

export function parseQuiz(code: string): Omit<QuizQuestion, 'id'>[] {
  type Draft = { prompt: string[]; options: { text: string; correct: boolean }[]; expl: string[]; mode: 'prompt' | 'options' | 'expl' };
  const drafts: Draft[] = [];
  let cur: Draft | null = null;
  let inFence = false;
  for (const line of code.split('\n')) {
    if (!inFence && /^Q:\s?/.test(line)) {
      cur = { prompt: [line.replace(/^Q:\s?/, '')], options: [], expl: [], mode: 'prompt' };
      drafts.push(cur);
      continue;
    }
    if (!cur) continue;
    if (cur.mode === 'prompt' && FENCE_OPEN.test(line)) inFence = !inFence;
    if (cur.mode !== 'expl' && !inFence && /^[+-]\s+/.test(line)) {
      cur.mode = 'options';
      cur.options.push({ text: line.replace(/^[+-]\s+/, '').trim(), correct: line.startsWith('+') });
    } else if (!inFence && /^E:\s?/.test(line)) {
      cur.mode = 'expl';
      cur.expl.push(line.replace(/^E:\s?/, ''));
    } else if (cur.mode === 'prompt') cur.prompt.push(line);
    else if (cur.mode === 'expl') cur.expl.push(line);
  }
  return drafts.map((d) => ({
    prompt: d.prompt.join('\n').trim(),
    options: d.options,
    explanation: d.expl.join('\n').trim(),
  }));
}

/** Walk lines of markdown yielding only those outside fenced code. */
function* proseLines(body: string): Generator<{ line: string; index: number }> {
  let fence = 0;
  const lines = body.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const m = FENCE_OPEN.exec(line);
    if (m) {
      const len = (m[1] ?? '').length;
      if (fence === 0) { fence = len; continue; }
      if (len >= fence && /^(`{3,}|~{3,})\s*$/.test(line)) { fence = 0; continue; }
    }
    if (fence === 0) yield { line, index: i };
  }
}

export function extractHeadings(body: string): Heading[] {
  const out: Heading[] = [];
  for (const { line } of proseLines(body)) {
    const m = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) out.push({ depth: (m[1] ?? '').length as 2 | 3, text: (m[2] ?? '').replace(/[`*_]/g, ''), id: slugify(m[2] ?? '') });
  }
  return out;
}

export interface Section { heading: string; slug: string; text: string }

/** Split a document into H2 sections (fence-aware). Text before the first H2 is returned with heading ''. */
export function splitSections(body: string): Section[] {
  const lines = body.split('\n');
  const starts: { index: number; heading: string }[] = [];
  for (const { line, index } of proseLines(body)) {
    const m = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) starts.push({ index, heading: (m[1] ?? '').replace(/[`*_]/g, '') });
  }
  const sections: Section[] = [];
  const firstStart = starts[0]?.index ?? lines.length;
  const intro = lines.slice(0, firstStart).join('\n').trim();
  if (intro) sections.push({ heading: '', slug: '', text: intro });
  starts.forEach((s, i) => {
    const end = starts[i + 1]?.index ?? lines.length;
    sections.push({ heading: s.heading, slug: slugify(s.heading), text: lines.slice(s.index + 1, end).join('\n').trim() });
  });
  return sections;
}

export function stripMarkdown(s: string): string {
  return s
    .replace(/^(`{3,}|~{3,}).*$/gm, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^>\s?(\[!\w+\])?/gm, '')
    .replace(/[#*_`|>]/g, ' ')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function readingMinutes(body: string): number {
  const words = stripMarkdown(body).split(' ').length;
  return Math.max(1, Math.round(words / 190));
}
