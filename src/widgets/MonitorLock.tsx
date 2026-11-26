import { useState } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { cn } from '../lib/utils';

type ThreadId = 'T1' | 'T2';
interface Sim { owner: ThreadId | null; holds: number; queue: ThreadId[]; log: string[] }
const initial: Sim = { owner: null, holds: 0, queue: [], log: ['Monitor is free. Pick an action.'] };

function enter(s: Sim, t: ThreadId): Sim {
  if (s.queue.includes(t)) return { ...s, log: [`${t} is already BLOCKED and cannot act until the owner exits.`, ...s.log] };
  if (s.owner === null) return { ...s, owner: t, holds: 1, log: [`${t} acquires the monitor (hold count 1).`, ...s.log] };
  if (s.owner === t) return { ...s, holds: s.holds + 1, log: [`${t} re-enters: synchronized is reentrant, hold count ${s.holds + 1}.`, ...s.log] };
  return { ...s, queue: [...s.queue, t], log: [`${t} tries to enter but ${s.owner} owns the monitor, so ${t} becomes BLOCKED in the entry set.`, ...s.log] };
}

function exit(s: Sim, t: ThreadId): Sim {
  if (s.owner !== t) return { ...s, log: [`${t} does not own the monitor, nothing to exit.`, ...s.log] };
  if (s.holds > 1) return { ...s, holds: s.holds - 1, log: [`${t} leaves one nested block (hold count ${s.holds - 1}). Lock still held.`, ...s.log] };
  const [next, ...rest] = s.queue;
  if (next) return { owner: next, holds: 1, queue: rest, log: [`${t} releases. The JVM picks ${next} from the entry set; it becomes RUNNABLE and owns the monitor.`, ...s.log] };
  return { owner: null, holds: 0, queue: [], log: [`${t} releases the monitor. It is free again.`, ...s.log] };
}

function state(s: Sim, t: ThreadId): { label: string; tone: string } {
  if (s.owner === t) return { label: `RUNNABLE, inside synchronized (holds ${s.holds})`, tone: 'border-teal/50 bg-teal-soft' };
  if (s.queue.includes(t)) return { label: 'BLOCKED, waiting for monitor', tone: 'border-danger/50 bg-danger-soft' };
  return { label: 'RUNNABLE, outside synchronized', tone: 'border-border bg-surface' };
}

export default function MonitorLock() {
  const [sim, setSim] = useState<Sim>(initial);
  return (
    <div className="rounded-xl border border-border bg-surface-2/50 p-4" role="group" aria-label="Interactive monitor lock simulation">
      <div className="mb-4 flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
        {sim.owner ? <Lock className="size-5 text-accent-text" aria-hidden /> : <LockOpen className="size-5 text-fg-3" aria-hidden />}
        <div className="text-sm">
          <p className="font-medium">Shared object monitor (<code className="font-mono text-xs">synchronized (this)</code>)</p>
          <p className="text-fg-2">Owner: <b>{sim.owner ?? 'none'}</b> · Entry set: <b>{sim.queue.length ? sim.queue.join(', ') : 'empty'}</b></p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(['T1', 'T2'] as ThreadId[]).map((t) => {
          const st = state(sim, t);
          return (
            <div key={t} className={cn('rounded-xl border p-3 transition-colors', st.tone)}>
              <p className="text-sm font-semibold">Thread {t}</p>
              <p className="mb-2 text-xs text-fg-2">{st.label}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setSim(enter(sim, t))} className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white dark:text-[#101014]">Enter synchronized</button>
                <button type="button" onClick={() => setSim(exit(sim, t))} className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium hover:bg-surface-2">Exit block</button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-fg-3">
        <span>Try: T1 enter, then T2 enter, then T1 exit. Also try T1 enter twice.</span>
        <button type="button" onClick={() => setSim(initial)} className="font-medium text-accent-text hover:underline">Reset</button>
      </div>
      <ol className="mt-2 max-h-36 space-y-1 overflow-y-auto text-xs text-fg-2" aria-live="polite">
        {sim.log.slice(0, 6).map((l, i) => <li key={`${sim.log.length - i}`} className={i === 0 ? 'font-medium text-fg' : ''}>{l}</li>)}
      </ol>
    </div>
  );
}
