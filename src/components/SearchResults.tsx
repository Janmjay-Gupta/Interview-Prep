import { Link } from 'react-router';
import { BookOpen, Building2, Code2, HelpCircle, ListTree, type LucideIcon } from 'lucide-react';
import { highlightSegments, makeSnippet, queryTokens, type SearchHit, type SearchKind } from '../lib/search';
import { cn } from '../lib/utils';

const kindIcon: Record<SearchKind, LucideIcon> = {
  topic: BookOpen, section: ListTree, question: HelpCircle, problem: Code2, company: Building2,
};

export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  return (
    <>
      {highlightSegments(text, terms).map((s, i) =>
        s.hit ? <mark key={i} className="rounded-sm bg-accent-soft px-0.5 font-medium text-accent-text">{s.text}</mark> : <span key={i}>{s.text}</span>)}
    </>
  );
}

export function ResultRow({ hit, query, active, id, onNavigate }: { hit: SearchHit; query: string; active?: boolean; id?: string; onNavigate?: () => void }) {
  const terms = [...queryTokens(query), ...hit.terms];
  const Icon = kindIcon[hit.doc.kind];
  const showSnippet = hit.doc.kind !== 'topic' || hit.doc.text;
  return (
    <Link to={hit.doc.url} id={id} role="option" aria-selected={!!active} onClick={onNavigate} tabIndex={-1}
      className={cn('flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors', active ? 'bg-accent-soft' : 'hover:bg-surface-2')}>
      <Icon className="mt-0.5 size-4 shrink-0 text-fg-3" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium"><Highlight text={hit.doc.title} terms={terms} /></span>
        <span className="block truncate text-xs text-fg-3">{hit.doc.context}</span>
        {showSnippet && hit.doc.text && (
          <span className="mt-0.5 line-clamp-2 text-xs text-fg-2"><Highlight text={makeSnippet(hit.doc.text, terms)} terms={terms} /></span>
        )}
      </span>
    </Link>
  );
}
