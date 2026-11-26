import { describe, expect, it } from 'vitest';
import { extractBlocks, extractHeadings, parseQA, parseQuiz, splitSections, stripMarkdown } from '../lib/blocks';
import { parseFrontmatter } from '../lib/frontmatter';
import { hashId, slugify } from '../lib/utils';

describe('frontmatter', () => {
  it('parses key/value pairs and strips quotes', () => {
    const { data, body } = parseFrontmatter('---\nid: x\ntitle: "Hello: world"\n---\nBody');
    expect(data).toEqual({ id: 'x', title: 'Hello: world' });
    expect(body).toBe('Body');
  });
  it('returns the whole text when there is no front-matter', () => {
    expect(parseFrontmatter('# Just text').body).toBe('# Just text');
  });
});

describe('qa parsing', () => {
  it('extracts multi-line answers and supports 4-backtick fences around code fences', () => {
    const body = 'intro\n````qa\nQ: What is X?\nA: First line\n\n```java\nint a = 1;\n```\n\nQ: Second?\nA: Yes\n````\n';
    const blocks = extractBlocks(body, 'qa');
    expect(blocks).toHaveLength(1);
    const items = parseQA(blocks[0]!);
    expect(items.map((i) => i.q)).toEqual(['What is X?', 'Second?']);
    expect(items[0]!.a).toContain('int a = 1;');
  });
});

describe('quiz parsing', () => {
  it('reads options, the correct marker and explanation', () => {
    const [q] = parseQuiz('Q: Pick one\n- wrong\n+ right\nE: because\nmore');
    expect(q!.options).toEqual([{ text: 'wrong', correct: false }, { text: 'right', correct: true }]);
    expect(q!.explanation).toBe('because\nmore');
  });
  it('does not treat list-like lines inside a code fence in the prompt as options', () => {
    const [q] = parseQuiz('Q: Output?\n\n```java\n- x\n```\n- a\n+ b\nE: ok');
    expect(q!.options).toHaveLength(2);
    expect(q!.prompt).toContain('- x');
  });
});

describe('headings and sections', () => {
  const body = '## One\ntext\n```md\n## Not a heading\n```\n## Two\nmore\n### Sub';
  it('ignores headings inside code fences', () => {
    expect(extractHeadings(body).map((h) => h.text)).toEqual(['One', 'Two', 'Sub']);
  });
  it('splits on level-2 headings only', () => {
    const sections = splitSections(body);
    expect(sections.map((s) => s.heading)).toEqual(['One', 'Two']);
    expect(sections[0]!.text).toContain('## Not a heading');
  });
  it('slugs match between extraction and rendering rules', () => {
    expect(slugify('What is `HashMap`? (internals)')).toBe('what-is-hashmap-internals');
  });
});

describe('helpers', () => {
  it('hashId is deterministic and differs for different input', () => {
    expect(hashId('a')).toBe(hashId('a'));
    expect(hashId('a')).not.toBe(hashId('b'));
  });
  it('stripMarkdown removes fences and formatting', () => {
    expect(stripMarkdown('**bold** `code`\n```java\nx\n```')).toContain('bold');
  });
});
