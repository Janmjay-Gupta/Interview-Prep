import { describe, expect, it } from 'vitest';
import { content, REQUIRED_PROBLEM_SECTIONS } from '../lib/content';
import { extractBlocks } from '../lib/blocks';

describe('content integrity', () => {
  it('has no validation errors', () => { expect(content.errors).toEqual([]); });

  it('has unique topic ids and substantial bodies', () => {
    const ids = content.topics.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of content.topics) expect(t.body.length, t.id).toBeGreaterThan(1500);
  });

  it('teaches every topic with interview questions, a quiz and a quick revision section', () => {
    for (const t of content.topics) {
      expect(t.questions.length, `${t.id} questions`).toBeGreaterThanOrEqual(3);
      expect(t.quiz.length, `${t.id} quiz`).toBeGreaterThanOrEqual(2);
      const headings = t.headings.map((h) => h.text.toLowerCase());
      expect(headings, t.id).toContain('interview questions');
      expect(headings, t.id).toContain('quick revision');
    }
  });

  it('keeps question and quiz ids unique and every quiz well-formed', () => {
    const ids = new Set<string>();
    for (const t of content.topics) {
      for (const q of [...t.questions, ...t.quiz]) { expect(ids.has(q.id), q.id).toBe(false); ids.add(q.id); }
      for (const q of t.quiz) {
        expect(q.options.length, q.id).toBeGreaterThanOrEqual(2);
        expect(q.options.filter((o) => o.correct).length, `${t.id}: ${q.prompt}`).toBe(1);
        expect(q.explanation.length, q.id).toBeGreaterThan(5);
      }
    }
  });

  it('gives every problem all required sections and a runnable solution', () => {
    expect(content.problems.length).toBeGreaterThanOrEqual(18);
    for (const p of content.problems) {
      for (const s of REQUIRED_PROBLEM_SECTIONS) expect(p.sections[s], `${p.id}:${s}`).toBeTruthy();
      expect(p.sections['optimized solution']).toContain('```java');
    }
  });

  it('every subject declared in meta has topics, and every EPAM company page loads', () => {
    for (const s of content.subjects) expect(content.topics.some((t) => t.subject === s.id), s.id).toBe(true);
    const epam = content.companyById.get('epam')!;
    expect(epam.pages.map((p) => p.id)).toEqual(['overview', 'study-path', 'rounds', 'round-2-questions', 'round-2-questions-2', 'round-3-questions', 'public-reports', 'checklist']);
  });

  it('internal links in company pages point at real topics and problems', () => {
    const bad: string[] = [];
    for (const c of content.companies) for (const p of c.pages) {
      for (const m of p.body.matchAll(/\]\((\/(?:topic|practice)\/[a-z0-9-]+)\)/g)) {
        const [, kind, id] = /\/(topic|practice)\/(.+)/.exec(m[1]!)!;
        const ok = kind === 'topic' ? content.topicById.has(id!) : content.problemById.has(id!);
        if (!ok) bad.push(`${p.id}: ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('marks every EPAM-tagged company problem as a real problem', () => {
    for (const p of content.problems) for (const c of p.companies) expect(content.companyById.has(c), `${p.id} -> ${c}`).toBe(true);
  });

  it('Mermaid diagrams are syntactically valid', async () => {
    const mermaid = (await import('mermaid')).default;
    mermaid.initialize({ startOnLoad: false });
    const failures: string[] = [];
    for (const t of content.topics) {
      for (const [i, code] of extractBlocks(t.body, 'mermaid').entries()) {
        try { await mermaid.parse(code); } catch (e) { failures.push(`${t.id} #${i + 1}: ${(e as Error).message.split('\n')[0]}`); }
      }
    }
    expect(failures).toEqual([]);
  }, 60_000);
});
