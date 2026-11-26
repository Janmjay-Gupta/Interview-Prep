import { Link } from 'react-router';
import { CheckCircle2, CircleDot, Clock } from 'lucide-react';
import type { Topic } from '../lib/types';
import { useAppState } from '../lib/store';
import { FrequencyBadge } from './Badges';

export function TopicCard({ topic }: { topic: Topic }) {
  const { topics } = useAppState();
  const status = topics[topic.id]?.status ?? 'todo';
  return (
    <Link to={`/topic/${topic.id}`} className="group flex flex-col rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:bg-surface-2/60">
      <div className="mb-1 flex items-start justify-between gap-2">
        <h3 className="font-medium leading-snug group-hover:text-accent-text">{topic.title}</h3>
        {status === 'completed' && <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal" aria-label="Completed" />}
        {status === 'in_progress' && <CircleDot className="mt-0.5 size-4 shrink-0 text-accent-text" aria-label="In progress" />}
      </div>
      <p className="line-clamp-2 text-sm text-fg-2">{topic.summary}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-fg-3">
        <FrequencyBadge value={topic.frequency} />
        <span className="inline-flex items-center gap-1"><Clock className="size-3" aria-hidden /> {topic.minutes} min</span>
        {topic.questions.length > 0 && <span>{topic.questions.length} questions</span>}
      </div>
    </Link>
  );
}
