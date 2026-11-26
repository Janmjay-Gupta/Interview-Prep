import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useSearchHits } from '../lib/hooks';
import { KIND_LABEL, KIND_ORDER, type SearchKind, type SearchOptions } from '../lib/search';
import { EmptyState } from './ui';
import { ResultRow } from './SearchResults';

/** Contextual search box. Renders results below itself and exposes whether a query is active. */
export function InlineSearch({ scope, scopeLabel, options, children }: {
  scope: string; scopeLabel: string; options: SearchOptions; children: (searching: boolean) => React.ReactNode;
}) {
  const [query, setQuery] = useState('');
  const hits = useSearchHits(query, { ...options, limit: 30 });
  const searching = query.trim().length > 0;
  return (
    <div>
      <div className="relative mb-6 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search in ${scopeLabel}`} aria-label={`Search in ${scope}`}
          className="w-full rounded-xl border border-border bg-surface py-2 pl-9 pr-9 text-sm outline-none transition-colors placeholder:text-fg-3 focus:border-accent" />
        {searching && (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-fg-3 hover:bg-surface-2">
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      {searching ? (
        hits.length === 0 ? (
          <EmptyState icon={Search} title="No matches">Try a shorter term, or search a different spelling. Results include topics, sections and questions.</EmptyState>
        ) : (
          <div role="listbox" aria-label="Search results" className="space-y-5">
            {KIND_ORDER.filter((k) => hits.some((h) => h.doc.kind === k)).map((k: SearchKind) => (
              <section key={k}>
                <h2 className="mb-1 px-3 text-xs font-medium text-fg-3">{KIND_LABEL[k]}</h2>
                {hits.filter((h) => h.doc.kind === k).map((h) => <ResultRow key={h.doc.id} hit={h} query={query} />)}
              </section>
            ))}
          </div>
        )
      ) : children(false)}
    </div>
  );
}
