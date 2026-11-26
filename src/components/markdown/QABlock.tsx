import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Bookmark, ChevronDown, Flag } from 'lucide-react';
import { parseQA } from '../../lib/blocks';
import { actions, useAppState } from '../../lib/store';
import { cn, hashId } from '../../lib/utils';
import { Button } from '../ui';
import { Markdown } from './Markdown';
import { useScope } from './context';

function QAItem({ q, a, id }: { q: string; a: string; id: string }) {
  const hash = id.split(':').pop() ?? '';
  const anchor = `q-${hash}`;
  const [params] = useSearchParams();
  const forced = params.get('s') === anchor;
  const [open, setOpen] = useState(forced);
  const [prevForced, setPrevForced] = useState(forced);
  if (forced !== prevForced) { setPrevForced(forced); if (forced) setOpen(true); }
  const { bookmarks, difficult } = useAppState();
  const marked = id in bookmarks;
  const flagged = id in difficult;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (forced) ref.current?.scrollIntoView({ block: 'center' }); }, [forced]);

  return (
    <div ref={ref} id={anchor} className={cn('rounded-xl border bg-surface transition-colors', open ? 'border-border-strong' : 'border-border')}>
      <div className="flex items-start gap-1 pr-2">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-start gap-3 rounded-xl px-4 py-3 text-left font-medium leading-snug hover:text-accent-text">
          <ChevronDown className={cn('mt-1 size-4 shrink-0 text-fg-3 transition-transform', open && 'rotate-180')} aria-hidden />
          <span>{q}</span>
        </button>
        <div className="flex shrink-0 pt-2">
          <button type="button" aria-label={marked ? 'Remove bookmark' : 'Bookmark question'} aria-pressed={marked} onClick={() => actions.toggleBookmark(id)}
            className={cn('grid size-8 place-items-center rounded-lg hover:bg-surface-2', marked ? 'text-accent-text' : 'text-fg-3')}>
            <Bookmark className={cn('size-4', marked && 'fill-current')} aria-hidden />
          </button>
          <button type="button" aria-label={flagged ? 'Unmark as difficult' : 'Mark as difficult'} aria-pressed={flagged} onClick={() => actions.toggleDifficult(id)}
            className={cn('grid size-8 place-items-center rounded-lg hover:bg-surface-2', flagged ? 'text-warn' : 'text-fg-3')}>
            <Flag className={cn('size-4', flagged && 'fill-current')} aria-hidden />
          </button>
        </div>
      </div>
      {open && (
        <div className="anim-fade border-t border-border px-4 py-4">
          <div className="article !max-w-none"><Markdown>{a}</Markdown></div>
        </div>
      )}
    </div>
  );
}

export function QABlock({ code }: { code: string }) {
  const { scopeId } = useScope();
  const items = useMemo(() => parseQA(code).map((x) => ({ ...x, id: `${scopeId}:${hashId(x.q)}` })), [code, scopeId]);
  const [version, setVersion] = useState(0);
  if (!items.length) return null;
  return (
    <section aria-label="Interview questions" className="not-prose space-y-2.5">
      <div className="flex items-center justify-between text-xs text-fg-3">
        <span>Try answering aloud first, then open the answer. Bookmark to save, flag what felt hard.</span>
        <Button variant="ghost" className="!px-2 !py-1 text-xs" onClick={() => setVersion(version + 1)}>Collapse all</Button>
      </div>
      <div key={version} className="space-y-2.5">
        {items.map((it) => <QAItem key={it.id} {...it} />)}
      </div>
    </section>
  );
}
