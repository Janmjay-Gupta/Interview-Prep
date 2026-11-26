import type { Content, Topic } from './types';
import type { AppState } from './store';

const DAY = 86_400_000;

export interface SubjectProgress { subjectId: string; total: number; completed: number; inProgress: number }

export function subjectProgress(content: Content, state: AppState): SubjectProgress[] {
  return content.subjects.map((s) => {
    const list = content.topics.filter((t) => t.subject === s.id);
    return {
      subjectId: s.id,
      total: list.length,
      completed: list.filter((t) => state.topics[t.id]?.status === 'completed').length,
      inProgress: list.filter((t) => state.topics[t.id]?.status === 'in_progress').length,
    };
  });
}

export function overall(content: Content, state: AppState) {
  const total = content.topics.length;
  const completed = content.topics.filter((t) => state.topics[t.id]?.status === 'completed').length;
  const inProgress = content.topics.filter((t) => state.topics[t.id]?.status === 'in_progress').length;
  const solved = content.problems.filter((p) => state.problems[p.id] === 'solved').length;
  return { total, completed, inProgress, percent: total ? Math.round((completed / total) * 100) : 0, problems: content.problems.length, solved };
}

export function continueTopic(content: Content, state: AppState): Topic | undefined {
  const last = state.lastTopic ? content.topicById.get(state.lastTopic) : undefined;
  if (last && state.topics[last.id]?.status !== 'completed') return last;
  const next = content.topics.find((t) => (state.topics[t.id]?.status ?? 'todo') !== 'completed');
  return next ?? last;
}

export function recentTopics(content: Content, state: AppState, limit = 5): Topic[] {
  return Object.entries(state.topics)
    .filter(([, p]) => p.visitedAt > 0)
    .sort((a, b) => b[1].visitedAt - a[1].visitedAt)
    .flatMap(([id]) => { const t = content.topicById.get(id); return t ? [t] : []; })
    .slice(0, limit);
}

export function revisionPending(content: Content, state: AppState, now = Date.now()): { topic: Topic; reason: string }[] {
  const out: { topic: Topic; reason: string }[] = [];
  for (const t of content.topics) {
    const p = state.topics[t.id];
    if (!p) continue;
    if (p.revise) out.push({ topic: t, reason: 'Marked for revision' });
    else if (p.status === 'completed' && now - p.visitedAt > 7 * DAY) out.push({ topic: t, reason: 'Not reviewed for over a week' });
  }
  return out;
}

export function weakAreas(content: Content, state: AppState): { topic: Topic; reason: string; score: number }[] {
  const out: { topic: Topic; reason: string; score: number }[] = [];
  for (const t of content.topics) {
    const prefix = `${t.id}:`;
    const answers = Object.entries(state.quizAnswers).filter(([k]) => k.startsWith(prefix));
    const wrong = answers.filter(([, ok]) => !ok).length;
    const flagged = Object.keys(state.difficult).filter((k) => k.startsWith(prefix)).length;
    const reasons: string[] = [];
    if (answers.length > 0 && wrong / answers.length >= 0.4) reasons.push(`${wrong} of ${answers.length} quiz answers wrong`);
    if (flagged > 0) reasons.push(`${flagged} question${flagged > 1 ? 's' : ''} flagged difficult`);
    if (reasons.length) out.push({ topic: t, reason: reasons.join(' · '), score: wrong + flagged * 1.5 });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function quizScore(topic: Topic, state: AppState): { answered: number; correct: number; total: number } {
  const ids = topic.quiz.map((q) => q.id);
  const answered = ids.filter((id) => id in state.quizAnswers).length;
  return { answered, correct: ids.filter((id) => state.quizAnswers[id]).length, total: ids.length };
}
