import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark' | 'system';
export type TopicStatus = 'todo' | 'in_progress' | 'completed';
export type ProblemStatus = 'todo' | 'attempted' | 'solved';

export interface TopicProgress { status: TopicStatus; visitedAt: number; revise: boolean }

export interface AppState {
  v: 1;
  theme: Theme;
  sidebarCollapsed: boolean;
  topics: Record<string, TopicProgress>;
  bookmarks: Record<string, number>;
  difficult: Record<string, number>;
  quizAnswers: Record<string, boolean>;
  problems: Record<string, ProblemStatus>;
  checks: Record<string, boolean>;
  lastTopic: string | null;
}

export const STORAGE_KEY = 'prep-platform:v1';

export const defaultState = (): AppState => ({
  v: 1, theme: 'system', sidebarCollapsed: false, topics: {}, bookmarks: {}, difficult: {},
  quizAnswers: {}, problems: {}, checks: {}, lastTopic: null,
});

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function pick<T>(raw: unknown, guard: (x: unknown) => x is T): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isRecord(raw)) return out;
  for (const [k, v] of Object.entries(raw)) if (guard(v)) out[k] = v;
  return out;
}

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isBool = (x: unknown): x is boolean => typeof x === 'boolean';
const isProblemStatus = (x: unknown): x is ProblemStatus => x === 'todo' || x === 'attempted' || x === 'solved';
const isTopicProgress = (x: unknown): x is TopicProgress =>
  isRecord(x) && (x.status === 'todo' || x.status === 'in_progress' || x.status === 'completed') && isNum(x.visitedAt) && isBool(x.revise);

/** Turn arbitrary (possibly corrupt) JSON into a valid AppState, dropping anything malformed. */
export function sanitizeState(raw: unknown): AppState {
  const base = defaultState();
  if (!isRecord(raw)) return base;
  return {
    v: 1,
    theme: raw.theme === 'light' || raw.theme === 'dark' || raw.theme === 'system' ? raw.theme : base.theme,
    sidebarCollapsed: isBool(raw.sidebarCollapsed) ? raw.sidebarCollapsed : false,
    topics: pick(raw.topics, isTopicProgress),
    bookmarks: pick(raw.bookmarks, isNum),
    difficult: pick(raw.difficult, isNum),
    quizAnswers: pick(raw.quizAnswers, isBool),
    problems: pick(raw.problems, isProblemStatus),
    checks: pick(raw.checks, isBool),
    lastTopic: typeof raw.lastTopic === 'string' ? raw.lastTopic : null,
  };
}

export function loadState(): AppState {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    return text ? sanitizeState(JSON.parse(text)) : defaultState();
  } catch {
    return defaultState();
  }
}

let state: AppState = loadState();
const listeners = new Set<() => void>();

function emit() { listeners.forEach((l) => l()); }

export function getState(): AppState { return state; }

export function setState(update: (s: AppState) => AppState): void {
  state = update(state);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Could not persist progress (storage unavailable or full).', e);
  }
  emit();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-read from storage (used by tests and cross-tab sync). */
export function reloadState(): void { state = loadState(); emit(); }

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY || e.key === null) reloadState(); });
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/* ---------- Actions ---------- */
const toggleIn = (rec: Record<string, number>, id: string): Record<string, number> => {
  const next = { ...rec };
  if (id in next) delete next[id]; else next[id] = Date.now();
  return next;
};

export const actions = {
  setTheme: (theme: Theme) => setState((s) => ({ ...s, theme })),
  setSidebarCollapsed: (sidebarCollapsed: boolean) => setState((s) => ({ ...s, sidebarCollapsed })),
  setTopicStatus: (id: string, status: TopicStatus) =>
    setState((s) => ({ ...s, topics: { ...s.topics, [id]: { visitedAt: s.topics[id]?.visitedAt ?? Date.now(), revise: s.topics[id]?.revise ?? false, status } } })),
  visitTopic: (id: string) =>
    setState((s) => {
      const cur = s.topics[id];
      return { ...s, lastTopic: id, topics: { ...s.topics, [id]: { revise: cur?.revise ?? false, status: cur?.status && cur.status !== 'todo' ? cur.status : 'in_progress', visitedAt: Date.now() } } };
    }),
  toggleRevise: (id: string) =>
    setState((s) => ({ ...s, topics: { ...s.topics, [id]: { status: s.topics[id]?.status ?? 'todo', visitedAt: s.topics[id]?.visitedAt ?? Date.now(), revise: !(s.topics[id]?.revise ?? false) } } })),
  toggleBookmark: (id: string) => setState((s) => ({ ...s, bookmarks: toggleIn(s.bookmarks, id) })),
  toggleDifficult: (id: string) => setState((s) => ({ ...s, difficult: toggleIn(s.difficult, id) })),
  recordQuiz: (id: string, correct: boolean) => setState((s) => ({ ...s, quizAnswers: { ...s.quizAnswers, [id]: correct } })),
  setProblemStatus: (id: string, status: ProblemStatus) => setState((s) => ({ ...s, problems: { ...s.problems, [id]: status } })),
  setCheck: (id: string, value: boolean) => setState((s) => ({ ...s, checks: { ...s.checks, [id]: value } })),
  resetAll: () => setState(() => ({ ...defaultState(), theme: state.theme })),
};
