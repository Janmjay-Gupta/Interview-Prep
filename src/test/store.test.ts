import { describe, expect, it } from 'vitest';
import { STORAGE_KEY, actions, defaultState, getState, loadState, reloadState, sanitizeState } from '../lib/store';
import { overall, revisionPending, weakAreas } from '../lib/progress';
import { content } from '../lib/content';

describe('sanitizeState', () => {
  it('falls back to defaults for non-objects', () => {
    expect(sanitizeState(null)).toEqual(defaultState());
    expect(sanitizeState('nope')).toEqual(defaultState());
    expect(sanitizeState([1, 2])).toEqual(defaultState());
  });
  it('drops malformed entries but keeps valid ones', () => {
    const s = sanitizeState({
      theme: 'blue', topics: { a: { status: 'completed', visitedAt: 1, revise: false }, b: { status: 'bogus' }, c: 5 },
      bookmarks: { q1: 123, q2: 'x' }, problems: { p: 'solved', q: 'maybe' }, checks: { k: true, j: 'yes' },
    });
    expect(s.theme).toBe('system');
    expect(Object.keys(s.topics)).toEqual(['a']);
    expect(s.bookmarks).toEqual({ q1: 123 });
    expect(s.problems).toEqual({ p: 'solved' });
    expect(s.checks).toEqual({ k: true });
  });
});

describe('persistence', () => {
  it('survives corrupt JSON in localStorage', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadState()).toEqual(defaultState());
  });
  it('writes progress to localStorage and restores it after a reload', () => {
    actions.setTopicStatus('hashmap-internals', 'completed');
    actions.toggleBookmark('q-1');
    actions.setProblemStatus('three-sum', 'solved');
    actions.setTheme('dark');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.topics['hashmap-internals'].status).toBe('completed');
    reloadState();
    const s = getState();
    expect(s.topics['hashmap-internals']?.status).toBe('completed');
    expect('q-1' in s.bookmarks).toBe(true);
    expect(s.problems['three-sum']).toBe('solved');
    expect(s.theme).toBe('dark');
  });
  it('toggles bookmarks off again', () => {
    actions.toggleBookmark('q-1'); actions.toggleBookmark('q-1');
    expect(getState().bookmarks).toEqual({});
  });
});

describe('progress selectors', () => {
  it('counts completed topics and solved problems', () => {
    actions.setTopicStatus(content.topics[0]!.id, 'completed');
    actions.setProblemStatus(content.problems[0]!.id, 'solved');
    const o = overall(content, getState());
    expect(o.completed).toBe(1);
    expect(o.solved).toBe(1);
    expect(o.percent).toBe(Math.round(100 / content.topics.length));
  });
  it('flags weak areas from wrong quiz answers and difficult questions', () => {
    const t = content.topics.find((x) => x.quiz.length > 0)!;
    actions.recordQuiz(t.quiz[0]!.id, false);
    expect(weakAreas(content, getState()).some((w) => w.topic.id === t.id)).toBe(true);
  });
  it('surfaces topics marked for revision', () => {
    actions.toggleRevise(content.topics[1]!.id);
    expect(revisionPending(content, getState()).map((r) => r.topic.id)).toContain(content.topics[1]!.id);
  });
});
