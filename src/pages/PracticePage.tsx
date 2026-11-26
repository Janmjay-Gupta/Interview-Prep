import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, Circle, CircleDot, Code2, Filter } from 'lucide-react';
import { DifficultyBadge, FrequencyBadge } from '../components/Badges';
import { InlineSearch } from '../components/InlineSearch';
import { Card, EmptyState, PageHeader, Segmented } from '../components/ui';
import { content } from '../lib/content';
import { useDocumentTitle } from '../lib/hooks';
import { useAppState, type ProblemStatus } from '../lib/store';
import type { Difficulty, Problem } from '../lib/types';

type GroupBy = 'difficulty' | 'pattern' | 'frequency';

export function ProblemStatusIcon({ status }: { status: ProblemStatus }) {
  if (status === 'solved') return <CheckCircle2 className="size-4 shrink-0 text-teal" aria-label="Solved" />;
  if (status === 'attempted') return <CircleDot className="size-4 shrink-0 text-accent-text" aria-label="Attempted" />;
  return <Circle className="size-4 shrink-0 text-fg-3/60" aria-label="Not started" />;
}

export function ProblemRow({ problem }: { problem: Problem }) {
  const { problems } = useAppState();
  return (
    <Link to={`/practice/${problem.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface-2/60">
      <ProblemStatusIcon status={problems[problem.id] ?? 'todo'} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{problem.title}</span>
        <span className="block truncate text-xs text-fg-3">{problem.pattern}{problem.companies.length ? ` · ${problem.companies.join(', ').toUpperCase()}` : ''}</span>
      </span>
      <span className="hidden sm:block"><FrequencyBadge value={problem.frequency} /></span>
      <DifficultyBadge value={problem.difficulty} />
    </Link>
  );
}

const sel = 'rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-accent';

export default function PracticePage() {
  useDocumentTitle('Coding practice');
  const { problems: progress } = useAppState();
  const [difficulty, setDifficulty] = useState<'all' | Difficulty>('all');
  const [pattern, setPattern] = useState('all');
  const [status, setStatus] = useState<'all' | ProblemStatus>('all');
  const [groupBy, setGroupBy] = useState<GroupBy>('difficulty');

  const patterns = useMemo(() => [...new Set(content.problems.map((p) => p.pattern))].sort(), []);
  const filtered = content.problems.filter((p) =>
    (difficulty === 'all' || p.difficulty === difficulty) && (pattern === 'all' || p.pattern === pattern) && (status === 'all' || (progress[p.id] ?? 'todo') === status));

  const groups = useMemo(() => {
    const keyOf = (p: Problem) => (groupBy === 'difficulty' ? p.difficulty : groupBy === 'pattern' ? p.pattern : p.frequency);
    const order = groupBy === 'difficulty' ? ['easy', 'medium', 'hard'] : groupBy === 'frequency' ? ['high', 'medium', 'low'] : patterns;
    const label = (k: string) => (groupBy === 'frequency' ? { high: 'Asked often', medium: 'Asked sometimes', low: 'Occasional' }[k] ?? k : k[0]!.toUpperCase() + k.slice(1));
    return order.map((k) => ({ key: k, label: label(k), items: filtered.filter((p) => keyOf(p) === k) })).filter((g) => g.items.length);
  }, [filtered, groupBy, patterns]);

  const solved = content.problems.filter((p) => progress[p.id] === 'solved').length;

  return (
    <div>
      <PageHeader title="Coding practice" description={`${solved} of ${content.problems.length} solved. Attempt each problem first: hints and solutions stay hidden until you open them.`} />
      <InlineSearch scope="coding problems" scopeLabel="coding problems" options={{ kinds: ['problem'] }}>
        {() => (
          <div>
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <Filter className="size-4 text-fg-3" aria-hidden />
              <select aria-label="Difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'all' | Difficulty)} className={sel}>
                <option value="all">Any difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
              </select>
              <select aria-label="Pattern" value={pattern} onChange={(e) => setPattern(e.target.value)} className={sel}>
                <option value="all">Any pattern</option>{patterns.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'all' | ProblemStatus)} className={sel}>
                <option value="all">Any status</option><option value="todo">Not started</option><option value="attempted">Attempted</option><option value="solved">Solved</option>
              </select>
              <div className="ml-auto"><Segmented label="Group by" value={groupBy} onChange={setGroupBy} options={[{ value: 'difficulty', label: 'Difficulty' }, { value: 'pattern', label: 'Pattern' }, { value: 'frequency', label: 'Frequency' }]} /></div>
            </div>
            {groups.length === 0 ? <EmptyState icon={Code2} title="No problems match these filters">Clear a filter to see more.</EmptyState> : (
              <div className="space-y-8">
                {groups.map((g) => (
                  <section key={g.key}>
                    <h2 className="mb-2 text-sm font-semibold">{g.label} <span className="font-normal text-fg-3">· {g.items.length}</span></h2>
                    <Card className="divide-y divide-border">{g.items.map((p) => <ProblemRow key={p.id} problem={p} />)}</Card>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}
      </InlineSearch>
    </div>
  );
}
