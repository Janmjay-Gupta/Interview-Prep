import { describe, expect, it } from 'vitest';
import { buildContent } from '../lib/content';
import { content } from '../lib/content';
import { createSearch, getSearch, highlightSegments, makeSnippet, queryTokens } from '../lib/search';
import { subjects } from '../content/meta';

describe('search over the real content', () => {
  const { search } = getSearch();
  it('finds a topic by title', () => {
    expect(search('concurrent hashmap', { kinds: ['topic'] })[0]?.doc.url).toBe('/topic/concurrent-collections');
  });
  it('is prefix and typo tolerant', () => {
    expect(search('transactio propagat').some((h) => h.doc.url.startsWith('/topic/transactional-internals'))).toBe(true);
    expect(search('hasmap').some((h) => h.doc.url.startsWith('/topic/hashmap-internals'))).toBe(true);
  });
  it('finds interview questions and coding problems', () => {
    expect(search('three sum', { kinds: ['problem'] })[0]?.doc.url).toBe('/practice/three-sum');
    expect(search('lost updates', { kinds: ['question'] }).length).toBeGreaterThan(0);
  });
  it('scopes results to a subject or company', () => {
    const spring = search('transaction', { subject: 'spring' });
    expect(spring.length).toBeGreaterThan(0);
    expect(spring.every((h) => h.doc.subject === 'spring')).toBe(true);
    const epam = search('questions', { company: 'epam' });
    expect(epam.length).toBeGreaterThan(0);
    expect(epam.every((h) => h.doc.company.split(' ').includes('epam'))).toBe(true);
  });
  it('indexes company pages', () => {
    expect(search('kafka', { kinds: ['company'] }).length).toBeGreaterThan(0);
  });
  it('returns nothing for an empty query', () => { expect(search('   ')).toEqual([]); });
});

describe('adding content automatically makes it searchable', () => {
  it('indexes a new topic file without code changes', () => {
    const extra = {
      '/src/content/topics/java/zebra.md': '---\ntitle: Zebra striping\nsubject: java\ngroup: collections\nsummary: A quirky xylophone topic\n---\n## Body\nUnique marker quokka.\n' + 'x'.repeat(5),
    };
    const built = buildContent(extra, subjects);
    expect(built.errors).toEqual([]);
    expect(createSearch(built).search('quokka')[0]?.doc.url).toContain('/topic/zebra');
  });
  it('reports invalid subjects and groups as errors instead of crashing', () => {
    const built = buildContent({ '/src/content/topics/x/a.md': '---\ntitle: A\nsubject: nope\ngroup: g\nsummary: s\n---\nbody' }, subjects);
    expect(built.errors[0]).toMatch(/unknown subject/);
  });
});

describe('highlighting', () => {
  it('splits text into hit and non-hit segments, case-insensitively', () => {
    const segs = highlightSegments('The HashMap grows', ['hashmap']);
    expect(segs.filter((s) => s.hit).map((s) => s.text)).toEqual(['HashMap']);
  });
  it('builds a snippet around the match', () => {
    const text = 'a'.repeat(200) + ' target ' + 'b'.repeat(200);
    expect(makeSnippet(text, ['target'])).toContain('target');
  });
  it('tokenises queries', () => { expect(queryTokens('Foo, bar  baz')).toEqual(['foo', 'bar', 'baz']); });
  it('has a non-trivial index', () => { expect(getSearch().size).toBeGreaterThan(content.topics.length * 3); });
});

describe('tokenizer', () => {
  it('splits camelCase compounds and keeps the original word', async () => {
    const { tokenize } = await import('../lib/search');
    expect(tokenize('ConcurrentHashMap')).toEqual(expect.arrayContaining(['ConcurrentHashMap', 'Concurrent', 'Hash', 'Map', 'HashMap']));
    expect(tokenize('foo-bar baz')).toEqual(['foo', 'bar', 'baz']);
  });
});
