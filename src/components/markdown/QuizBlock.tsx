import { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { parseQuiz } from '../../lib/blocks';
import { actions, useAppState } from '../../lib/store';
import { cn, hashId } from '../../lib/utils';
import { Badge } from '../ui';
import { Markdown } from './Markdown';
import { useScope } from './context';

function Question({ index, id, prompt, options, explanation }: { index: number; id: string; prompt: string; options: { text: string; correct: boolean }[]; explanation: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const { quizAnswers } = useAppState();
  const previous = quizAnswers[id];
  const answered = picked !== null;

  const choose = (i: number) => {
    if (answered) return;
    setPicked(i);
    actions.recordQuiz(id, options[i]?.correct === true);
  };

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="article !max-w-none min-w-0 font-medium"><Markdown>{`${index + 1}. ${prompt}`}</Markdown></div>
        {!answered && previous !== undefined && <Badge tone={previous ? 'teal' : 'danger'}>{previous ? 'Got it right before' : 'Missed before'}</Badge>}
      </div>
      <div role="radiogroup" aria-label={`Question ${index + 1} options`} className="space-y-2">
        {options.map((o, i) => {
          const isPicked = picked === i;
          const state = !answered ? 'idle' : o.correct ? 'correct' : isPicked ? 'wrong' : 'dim';
          return (
            <button key={i} type="button" role="radio" aria-checked={isPicked} disabled={answered && state === 'dim'} onClick={() => choose(i)}
              className={cn('flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                state === 'idle' && 'border-border hover:border-accent hover:bg-accent-soft',
                state === 'correct' && 'border-teal/50 bg-teal-soft',
                state === 'wrong' && 'border-danger/50 bg-danger-soft',
                state === 'dim' && 'border-border opacity-60')}>
              {state === 'correct' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
                : state === 'wrong' ? <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                : <span className="mt-1 size-3.5 shrink-0 rounded-full border border-border-strong" aria-hidden />}
              <span className="article !max-w-none [&_p]:m-0"><Markdown>{o.text}</Markdown></span>
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="anim-fade mt-3 rounded-lg bg-surface-2 p-3 text-sm" role="status">
          <p className="mb-1 font-semibold">{options[picked]?.correct ? 'Correct.' : 'Not quite.'}</p>
          <div className="article !max-w-none"><Markdown>{explanation}</Markdown></div>
          <button type="button" onClick={() => setPicked(null)} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline">
            <RotateCcw className="size-3" aria-hidden /> Try again
          </button>
        </div>
      )}
    </div>
  );
}

export function QuizBlock({ code }: { code: string }) {
  const { scopeId } = useScope();
  const { quizAnswers } = useAppState();
  const questions = useMemo(() => parseQuiz(code).map((q) => ({ ...q, id: `${scopeId}:${hashId(q.prompt)}` })), [code, scopeId]);
  const answered = questions.filter((q) => q.id in quizAnswers).length;
  const correct = questions.filter((q) => quizAnswers[q.id]).length;
  if (!questions.length) return null;
  return (
    <section aria-label="Knowledge check" className="space-y-3">
      <p className="text-xs text-fg-3">Saved score: {correct} correct of {answered} answered ({questions.length} questions)</p>
      {questions.map((q, i) => <Question key={q.id} index={i} {...q} />)}
    </section>
  );
}
