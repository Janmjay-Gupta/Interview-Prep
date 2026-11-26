import { useState } from 'react';
import { javaStringHash, spread } from '../lib/javaHash';
import { cn } from '../lib/utils';

interface Entry { key: string; hash: number }


function rebuild(entries: Entry[], n: number): Entry[][] {
  const t: Entry[][] = Array.from({ length: n }, () => []);
  for (const e of entries) t[(n - 1) & spread(e.hash)]?.push(e);
  return t;
}

export default function HashMapDemo() {
  const [input, setInput] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [n, setN] = useState(16);
  const [note, setNote] = useState('Type a key and press put. Capacity starts at 16, load factor 0.75, so resize happens when size exceeds 12.');
  const table = rebuild(entries, n);
  const preview = input ? javaStringHash(input) : null;

  const put = (key: string) => {
    const k = key.trim();
    if (!k) return;
    if (entries.some((e) => e.key === k)) { setNote(`"${k}" already exists: put() would replace its value, size stays ${entries.length}.`); return; }
    const hash = javaStringHash(k);
    const next = [...entries, { key: k, hash }];
    let cap = n;
    const msgs = [`"${k}": hashCode ${hash}, spread ${spread(hash)}, index = (${n} - 1) & spread = ${(n - 1) & spread(hash)}.`];
    const bucketLen = rebuild(next, cap)[(cap - 1) & spread(hash)]?.length ?? 0;
    if (bucketLen >= 9 && cap < 64) { cap *= 2; msgs.push(`Bucket now has ${bucketLen} nodes (it already held 8) but capacity < 64, so HashMap resizes instead of treeifying.`); }
    else if (bucketLen >= 9) msgs.push(`Bucket now has ${bucketLen} nodes (it already held 8) and capacity >= 64: the bin would become a red-black tree.`);
    while (next.length > cap * 0.75) { cap *= 2; msgs.push(`size ${next.length} > threshold, resize to ${cap}.`); }
    setN(cap); setEntries(next); setNote(msgs.join(' '));
    setInput('');
  };

  return (
    <div className="rounded-xl border border-border bg-surface-2/50 p-4" role="group" aria-label="Interactive HashMap bucket visualiser">
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); put(input); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="String key, e.g. Aa" aria-label="Key to put"
          className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 font-mono text-sm outline-none focus:border-accent" />
        <button type="submit" className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white dark:text-[#101014]">put</button>
        <button type="button" onClick={() => { put('Aa'); }} className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm hover:bg-surface-2">Add &quot;Aa&quot;</button>
        <button type="button" onClick={() => { put('BB'); }} className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm hover:bg-surface-2">Add &quot;BB&quot; (same hashCode)</button>
        <button type="button" onClick={() => { setEntries([]); setN(16); setNote('Reset.'); }} className="px-2 text-sm font-medium text-accent-text hover:underline">Reset</button>
      </form>
      {preview !== null && <p className="mt-2 font-mono text-xs text-fg-2">hashCode={preview} · spread={spread(preview)} · index={(n - 1) & spread(preview)}</p>}
      <p className="mt-2 text-sm text-fg-2" aria-live="polite">{note}</p>
      <p className="mt-2 text-xs text-fg-3">Capacity {n} · size {entries.length} · threshold {Math.floor(n * 0.75)}. Simplified model: resize ordering and treeification are approximated.</p>
      <div className="mt-3 grid gap-1.5 [grid-template-columns:repeat(auto-fill,minmax(8.5rem,1fr))]">
        {table.map((chain, i) => (
          <div key={i} className={cn('min-h-10 rounded-lg border px-2 py-1 text-xs', chain.length ? 'border-accent/40 bg-accent-soft' : 'border-border bg-surface')}>
            <span className="mr-1 font-mono text-fg-3">[{i}]</span>
            {chain.map((e, j) => <span key={e.key} className="font-mono">{j > 0 ? ' → ' : ''}{e.key}</span>)}
          </div>
        ))}
      </div>
    </div>
  );
}
