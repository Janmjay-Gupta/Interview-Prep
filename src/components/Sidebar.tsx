import { useState } from 'react';
import { NavLink, useMatch } from 'react-router';
import { Bookmark, Building2, CheckCircle2, ChevronRight, Circle, CircleDot, Code2, LayoutDashboard, Search, X } from 'lucide-react';
import { content, topicsOf } from '../lib/content';
import { subjectIcon } from '../lib/icons';
import { overall } from '../lib/progress';
import { useAppState, type TopicStatus } from '../lib/store';
import { cn } from '../lib/utils';
import { ProgressBar } from './ui';

const linkBase = 'flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition-colors';
const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(linkBase, isActive ? 'bg-accent-soft font-medium text-accent-text' : 'text-fg-2 hover:bg-surface-2 hover:text-fg');

function StatusIcon({ status }: { status: TopicStatus }) {
  if (status === 'completed') return <CheckCircle2 className="size-3.5 shrink-0 text-teal" aria-label="Completed" />;
  if (status === 'in_progress') return <CircleDot className="size-3.5 shrink-0 text-accent-text" aria-label="In progress" />;
  return <Circle className="size-3.5 shrink-0 text-fg-3/60" aria-label="Not started" />;
}

export function Sidebar({ mobileOpen, collapsed, onClose, onSearch }: { mobileOpen: boolean; collapsed: boolean; onClose: () => void; onSearch: () => void }) {
  const state = useAppState();
  const topicMatch = useMatch('/topic/:id');
  const subjectMatch = useMatch('/subject/:id');
  const activeSubject = subjectMatch?.params.id ?? (topicMatch?.params.id ? content.topicById.get(topicMatch.params.id)?.subject : undefined);
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({});
  const stats = overall(content, state);

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={onClose} aria-hidden />}
      <aside aria-label="Primary" id="sidebar"
        className={cn('fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border bg-surface transition-[transform,visibility] duration-200',
          mobileOpen ? 'translate-x-0' : 'max-lg:invisible max-lg:-translate-x-full', collapsed ? 'lg:invisible lg:-translate-x-full' : 'lg:translate-x-0')}>
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <NavLink to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <span className="grid size-7 place-items-center rounded-lg bg-accent text-white dark:text-[#101014]"><Code2 className="size-4" aria-hidden /></span>
            Interview Prep
          </NavLink>
          <button type="button" onClick={onClose} aria-label="Close navigation" className="grid size-8 place-items-center rounded-lg text-fg-3 hover:bg-surface-2 lg:hidden"><X className="size-4" aria-hidden /></button>
        </div>

        <button type="button" onClick={onSearch} className="mx-3 mb-2 mt-1 flex items-center gap-2 rounded-lg border border-border bg-bg px-3 py-1.5 text-sm text-fg-3 transition-colors hover:border-border-strong">
          <Search className="size-3.5" aria-hidden /> Search <kbd className="ml-auto font-mono text-[0.65rem]">⌘K</kbd>
        </button>

        <nav aria-label="Sections" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          <div className="space-y-0.5 py-1">
            <NavLink to="/" end className={linkClass}><LayoutDashboard className="size-4" aria-hidden /> Dashboard</NavLink>
            <NavLink to="/practice" className={linkClass}><Code2 className="size-4" aria-hidden /> Coding practice</NavLink>
            <NavLink to="/companies" className={linkClass}><Building2 className="size-4" aria-hidden /> Company prep</NavLink>
            <NavLink to="/saved" className={linkClass}><Bookmark className="size-4" aria-hidden /> Saved and revision</NavLink>
          </div>

          <p className="mb-1 mt-4 px-3 text-xs font-medium text-fg-3">Subjects</p>
          <div className="space-y-0.5">
            {content.subjects.map((s) => {
              const list = topicsOf(s.id);
              if (!list.length) return null;
              const Icon = subjectIcon(s.icon);
              const isOpen = openMap[s.id] ?? s.id === activeSubject;
              const done = list.filter((t) => state.topics[t.id]?.status === 'completed').length;
              return (
                <div key={s.id}>
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpenMap({ ...openMap, [s.id]: !isOpen })}
                    className={cn(linkBase, 'w-full text-left', s.id === activeSubject ? 'text-fg' : 'text-fg-2 hover:bg-surface-2 hover:text-fg')}>
                    <Icon className="size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{s.title}</span>
                    <span className="text-xs tabular-nums text-fg-3">{done}/{list.length}</span>
                    <ChevronRight className={cn('size-3.5 text-fg-3 transition-transform', isOpen && 'rotate-90')} aria-hidden />
                  </button>
                  {isOpen && (
                    <div className="ml-[1.15rem] border-l border-border pl-2">
                      <NavLink to={`/subject/${s.id}`} className={linkClass}>Overview</NavLink>
                      {s.groups.map((g) => {
                        const inGroup = list.filter((t) => t.group === g.id);
                        if (!inGroup.length) return null;
                        return (
                          <div key={g.id}>
                            <p className="px-3 pb-0.5 pt-2.5 text-[0.7rem] font-medium text-fg-3">{g.title}</p>
                            {inGroup.map((t) => (
                              <NavLink key={t.id} to={`/topic/${t.id}`} className={linkClass}>
                                <StatusIcon status={state.topics[t.id]?.status ?? 'todo'} />
                                <span className="min-w-0 truncate">{t.title}</span>
                              </NavLink>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-border px-4 py-3">
          <div className="mb-1.5 flex justify-between text-xs text-fg-2"><span>Overall progress</span><span className="tabular-nums">{stats.completed}/{stats.total} topics</span></div>
          <ProgressBar value={stats.completed} max={stats.total} label="Overall topic progress" />
        </div>
      </aside>
    </>
  );
}
