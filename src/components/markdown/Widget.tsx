import { lazy, Suspense } from 'react';

const registry = {
  'monitor-lock': lazy(() => import('../../widgets/MonitorLock')),
  hashmap: lazy(() => import('../../widgets/HashMapDemo')),
} as const;

export function Widget({ name }: { name: string }) {
  const Cmp = (registry as Record<string, (typeof registry)[keyof typeof registry]>)[name.trim()];
  if (!Cmp) return <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">Unknown interactive widget “{name.trim()}”.</p>;
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-surface-2" role="status" aria-label="Loading interactive demo" />}>
      <Cmp />
    </Suspense>
  );
}
