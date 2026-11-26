import type { ReactNode } from 'react';
import { AlertTriangle, BookOpen, Cog, Lightbulb, Skull, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

const kinds: Record<string, { title: string; icon: LucideIcon; box: string; head: string }> = {
  note: { title: 'Note', icon: BookOpen, box: 'bg-surface-2 border-border', head: 'text-fg-2' },
  tip: { title: 'Interview tip', icon: Lightbulb, box: 'bg-teal-soft border-teal/25', head: 'text-teal' },
  why: { title: 'Under the hood', icon: Cog, box: 'bg-accent-soft border-accent/25', head: 'text-accent-text' },
  warning: { title: 'Watch out', icon: AlertTriangle, box: 'bg-warn-soft border-warn/30', head: 'text-warn' },
  trap: { title: 'Interview trap', icon: Skull, box: 'bg-danger-soft border-danger/25', head: 'text-danger' },
};

export function Callout({ kind, children }: { kind: string; children: ReactNode }) {
  const k = kinds[kind] ?? kinds.note!;
  const Icon = k.icon;
  return (
    <aside className={cn('rounded-xl border px-4 py-3 text-[0.92rem] [&>*+*]:mt-2 [&_p]:max-w-none', k.box)}>
      <div className={cn('mb-1 flex items-center gap-1.5 text-xs font-semibold', k.head)}>
        <Icon className="size-3.5" aria-hidden /> {k.title}
      </div>
      {children}
    </aside>
  );
}
