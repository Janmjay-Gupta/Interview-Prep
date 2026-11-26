import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, Search } from 'lucide-react';
import { content } from '../lib/content';
import { useSearchHits } from '../lib/hooks';
import { recentTopics } from '../lib/progress';
import { KIND_LABEL, KIND_ORDER, type SearchHit, type SearchKind } from '../lib/search';
import { useAppState } from '../lib/store';
import { cn } from '../lib/utils';
import { ResultRow } from './SearchResults';

const FILTERS: { value: SearchKind | 'all'; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'topic', label: 'Topics' }, { value: 'section', label: 'Sections' },
  { value: 'question', label: 'Questions' }, { value: 'problem', label: 'Coding' }, { value: 'company', label: 'Companies' },
];
const PER_GROUP = 5;

export function SearchPalette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const state = useAppState();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchKind | 'all'>('all');
  const [active, setActive] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previous = useRef<Element | null>(document.activeElement);

  const hits = useSearchHits(query, { kinds: filter === 'all' ? undefined : [filter], limit: 60 });
  const grouped = useMemo(() => {
    const out: { kind: SearchKind; hits: SearchHit[] }[] = [];
    for (const kind of KIND_ORDER) {
      const list = hits.filter((h) => h.doc.kind === kind).slice(0, filter === 'all' ? PER_GROUP : 20);
      if (list.length) out.push({ kind, hits: list });
    }
    return out;
  }, [hits, filter]);
  const flat = useMemo(() => grouped.flatMap((g) => g.hits), [grouped]);
  const recents = useMemo(() => recentTopics(content, state, 4), [state]);
  const searching = query.trim().length > 0;
  const idle = useMemo(
    () => [
      ...[['Dashboard', '/'], ['Coding practice', '/practice'], ['Company preparation', '/companies'], ['Saved and revision', '/saved']].map(([label, url]) => ({ id: `link:${url}`, label: label!, url: url!, group: 'Jump to' })),
      ...recents.map((t) => ({ id: `topic:${t.id}`, label: t.title, url: `/topic/${t.id}`, group: 'Recently studied' })),
    ],
    [recents],
  );
  const count = searching ? flat.length : idle.length;
  const activeIndex = Math.min(active, Math.max(0, count - 1));

  useEffect(() => {
    const el = previous.current;
    return () => { if (el instanceof HTMLElement) el.focus(); };
  }, []);

  useEffect(() => {
    document.getElementById(`search-opt-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, flat]);

  const go = (url: string) => { onClose(); navigate(url); };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(count - 1, activeIndex + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(0, activeIndex - 1)); }
    else if (e.key === 'Enter') {
      const url = searching ? flat[activeIndex]?.doc.url : idle[activeIndex]?.url;
      if (url) { e.preventDefault(); go(url); }
    }
    else if (e.key === 'Tab') {
      const f = dialogRef.current?.querySelectorAll<HTMLElement>('input, button');
      if (!f?.length) return;
      const first = f[0]!, last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };

  let optionIndex = -1;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] anim-fade" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Search everything"
        className="anim-pop relative flex max-h-[70vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-[var(--shadow-lg)] focus-within:border-accent/60">
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="size-4 text-fg-3" aria-hidden />
          <input autoFocus value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} placeholder="Search topics, questions, code and company prep"
            role="combobox" aria-expanded={searching} aria-controls="search-listbox" aria-activedescendant={count ? `search-opt-${activeIndex}` : undefined} aria-label="Search"
            className="h-12 w-full bg-transparent text-[0.95rem] outline-none placeholder:text-fg-3" />
          <kbd className="rounded border border-border px-1.5 py-0.5 font-mono text-[0.65rem] text-fg-3">esc</kbd>
        </div>
        <div className="flex gap-1 overflow-x-auto border-b border-border px-3 py-2" role="group" aria-label="Filter results">
          {FILTERS.map((f) => (
            <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => { setFilter(f.value); setActive(0); }}
              className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors', filter === f.value ? 'bg-accent-soft text-accent-text' : 'text-fg-3 hover:bg-surface-2 hover:text-fg')}>
              {f.label}
            </button>
          ))}
        </div>
        <div id="search-listbox" role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto p-2">
          {!searching ? (
            <div className="p-1">
              {['Jump to', 'Recently studied'].map((group) => {
                const items = idle.map((it, index) => ({ ...it, index })).filter((it) => it.group === group);
                if (!items.length) return null;
                return (
                  <section key={group} className="mb-2" aria-label={group}>
                    <h2 className="px-3 py-1 text-xs font-medium text-fg-3">{group}</h2>
                    {items.map((it) => (
                      <button key={it.id} id={`search-opt-${it.index}`} type="button" role="option" aria-selected={it.index === activeIndex} tabIndex={-1}
                        onMouseMove={() => setActive(it.index)} onClick={() => go(it.url)}
                        className={cn('flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors', it.index === activeIndex ? 'bg-accent-soft text-accent-text' : 'hover:bg-surface-2')}>
                        {it.label} <ArrowRight className="size-3.5 text-fg-3" aria-hidden />
                      </button>
                    ))}
                  </section>
                );
              })}
              <p className="px-3 pb-1 pt-2 text-xs text-fg-3">Tip: search is fuzzy and prefix-aware, so “concurr hash” finds ConcurrentHashMap.</p>
            </div>
          ) : flat.length === 0 ? (
            <p role="status" className="px-4 py-10 text-center text-sm text-fg-2">No results for “{query}”. Try fewer or shorter words.</p>
          ) : (
            grouped.map((g) => (
              <section key={g.kind} className="mb-2" aria-label={KIND_LABEL[g.kind]}>
                <h2 className="px-3 py-1 text-xs font-medium text-fg-3">{KIND_LABEL[g.kind]}</h2>
                {g.hits.map((h) => {
                  optionIndex += 1;
                  return <ResultRow key={h.doc.id} hit={h} query={query} id={`search-opt-${optionIndex}`} active={optionIndex === activeIndex} onNavigate={onClose} />;
                })}
              </section>
            ))
          )}
        </div>
        <div className="flex items-center gap-4 border-t border-border px-4 py-2 text-xs text-fg-3">
          <span><kbd className="font-mono">↑↓</kbd> navigate</span><span><kbd className="font-mono">↵</kbd> open</span><span><kbd className="font-mono">esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
