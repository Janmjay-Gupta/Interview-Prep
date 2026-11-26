import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { getSearch, type SearchHit, type SearchKind, type SearchOptions } from './search';

/** Sets document.title for the current page. */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Interview Prep` : 'Interview Prep';
  }, [title]);
}

/** Scrolls to the element whose id is in the `?s=` query param whenever the page or param changes. */
export function useScrollToParam(pageKey: string) {
  const [params] = useSearchParams();
  const target = params.get('s');
  useEffect(() => {
    if (!target) { window.scrollTo({ top: 0 }); return; }
    const t = window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ block: 'start' }), 60);
    return () => window.clearTimeout(t);
  }, [pageKey, target]);
}

/** Debounces a fast-changing value (search-as-you-type). */
export function useDebounced<T>(value: T, ms = 120): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function useSearchHits(query: string, opts: SearchOptions = {}): SearchHit[] {
  const debounced = useDebounced(query);
  const { subject, company, limit } = opts;
  const kindsKey = opts.kinds?.join(',') ?? '';
  return useMemo(
    () => getSearch().search(debounced, { kinds: kindsKey ? (kindsKey.split(',') as SearchKind[]) : undefined, subject, company, limit }),
    [debounced, kindsKey, subject, company, limit],
  );
}

/** Tracks which heading id is currently nearest the top of the viewport. */
export function useActiveHeading(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join('|');
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !key) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: '-72px 0px -70% 0px' },
    );
    key.split('|').forEach((id) => { const el = document.getElementById(id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, [key]);
  return active;
}
