import { Link } from "react-router";
import {
  ArrowRight,
  Bookmark,
  Building2,
  Code2,
  Flag,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  Ring,
} from "../components/ui";
import { content } from "../lib/content";
import { useDocumentTitle } from "../lib/hooks";
import { subjectIcon } from "../lib/icons";
import {
  continueTopic,
  overall,
  recentTopics,
  revisionPending,
  subjectProgress,
  weakAreas,
} from "../lib/progress";
import { actions, useAppState } from "../lib/store";
import { plural, timeAgo } from "../lib/utils";

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function Dashboard() {
  useDocumentTitle("Dashboard");
  const state = useAppState();
  const stats = overall(content, state);
  const next = continueTopic(content, state);
  const subjectStats = subjectProgress(content, state);
  const recent = recentTopics(content, state);
  const revision = revisionPending(content, state);
  const weak = weakAreas(content, state);
  const saved = Object.entries(state.bookmarks)
    .sort((a, b) => b[1] - a[1])
    .flatMap(([id]) => {
      const q = content.questionById.get(id);
      return q ? [q] : [];
    });
  const started = stats.completed + stats.inProgress > 0;

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-[2.1rem] font-semibold tracking-tight">
          {started ? "Welcome back" : "Start your preparation"}
        </h1>
        <p className="mt-1.5 max-w-2xl text-[0.95rem] text-fg-2">
          {plural(stats.total, "topic")},{" "}
          {plural(stats.problems, "coding problem")} and company preparation in
          one place. Progress is saved in this browser.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card className="flex items-center gap-6 p-5">
          <Ring percent={stats.percent}>
            <span className="text-2xl font-semibold tabular-nums">
              {stats.percent}%
            </span>
          </Ring>
          <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-fg-3">Completed</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {stats.completed}
                <span className="text-sm font-normal text-fg-3">
                  {" "}
                  / {stats.total}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-fg-3">In progress</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {stats.inProgress}
              </dd>
            </div>
            <div>
              <dt className="text-fg-3">Coding solved</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {stats.solved}
                <span className="text-sm font-normal text-fg-3">
                  {" "}
                  / {stats.problems}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-fg-3">Saved questions</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {saved.length}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="flex flex-col justify-between p-5">
          <div>
            <p className="text-sm text-fg-3">
              {state.lastTopic && next?.id === state.lastTopic
                ? "Continue learning"
                : "Up next"}
            </p>
            {next ? (
              <>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">
                  {next.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-sm text-fg-2">
                  {next.summary}
                </p>
              </>
            ) : (
              <p className="mt-1 text-fg-2">
                Every topic is completed. Use revision and coding practice to
                keep it fresh.
              </p>
            )}
          </div>
          {next && (
            <Link
              to={`/topic/${next.id}`}
              className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] dark:text-[#101014]"
            >
              {state.topics[next.id] ? "Resume" : "Start"}{" "}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/practice"
          className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-border-strong"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent-text">
            <Code2 className="size-5" aria-hidden />
          </span>
          <span>
            <span className="block font-medium">Coding practice</span>
            <span className="text-sm text-fg-2">
              {stats.solved} of {stats.problems} solved
            </span>
          </span>
        </Link>
        <Link
          to="/companies"
          className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-border-strong"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-teal-soft text-teal">
            <Building2 className="size-5" aria-hidden />
          </span>
          <span>
            <span className="block font-medium">Company preparation</span>
            <span className="text-sm text-fg-2">
              {content.companies.map((c) => c.name).join(", ") ||
                "No companies yet"}
            </span>
          </span>
        </Link>
      </div>

      <Section title="Progress by subject">
        <Card className="divide-y divide-border">
          {subjectStats
            .filter((s) => s.total > 0)
            .map((s) => {
              const subject = content.subjects.find(
                (x) => x.id === s.subjectId,
              )!;
              const Icon = subjectIcon(subject.icon);
              return (
                <Link
                  key={s.subjectId}
                  to={`/subject/${s.subjectId}`}
                  className="flex items-center gap-4 px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface-2/60"
                >
                  <Icon className="size-4 shrink-0 text-fg-3" aria-hidden />
                  <span className="w-44 shrink-0 truncate text-sm font-medium sm:w-56">
                    {subject.title}
                  </span>
                  <ProgressBar
                    value={s.completed}
                    max={s.total}
                    label={`${subject.title} progress`}
                    className="flex-1"
                  />
                  <span className="w-14 text-right text-xs tabular-nums text-fg-3">
                    {s.completed}/{s.total}
                  </span>
                </Link>
              );
            })}
        </Card>
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Revision pending">
          {revision.length === 0 ? (
            <EmptyState icon={RotateCcw} title="Nothing to revise">
              Use “Revise later” on a topic, and completed topics resurface here
              after a week.
            </EmptyState>
          ) : (
            <Card className="divide-y divide-border">
              {revision.slice(0, 5).map(({ topic, reason }) => (
                <Link
                  key={topic.id}
                  to={`/topic/${topic.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {topic.title}
                    </span>
                    <span className="text-xs text-fg-3">{reason}</span>
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-fg-3"
                    aria-hidden
                  />
                </Link>
              ))}
            </Card>
          )}
        </Section>

        <Section title="Weak areas">
          {weak.length === 0 ? (
            <EmptyState icon={Flag} title="No weak areas yet">
              Answer quizzes and flag hard questions. Topics with misses or
              flags show up here.
            </EmptyState>
          ) : (
            <Card className="divide-y divide-border">
              {weak.slice(0, 5).map(({ topic, reason }) => (
                <Link
                  key={topic.id}
                  to={`/topic/${topic.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {topic.title}
                    </span>
                    <span className="text-xs text-fg-3">{reason}</span>
                  </span>
                  <Badge tone="warn">Review</Badge>
                </Link>
              ))}
            </Card>
          )}
        </Section>

        <Section title="Recently studied">
          {recent.length === 0 ? (
            <EmptyState icon={Sparkles} title="No activity yet">
              Open any topic from the sidebar and it will appear here.
            </EmptyState>
          ) : (
            <Card className="divide-y divide-border">
              {recent.map((t) => (
                <Link
                  key={t.id}
                  to={`/topic/${t.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2/60"
                >
                  <span className="truncate text-sm font-medium">
                    {t.title}
                  </span>
                  <span className="shrink-0 text-xs text-fg-3">
                    {timeAgo(state.topics[t.id]?.visitedAt ?? 0)}
                  </span>
                </Link>
              ))}
            </Card>
          )}
        </Section>

        <Section
          title="Bookmarked questions"
          action={
            saved.length > 0 ? (
              <Link
                to="/saved"
                className="text-sm font-medium text-accent-text hover:underline"
              >
                View all
              </Link>
            ) : undefined
          }
        >
          {saved.length === 0 ? (
            <EmptyState icon={Bookmark} title="No bookmarks yet">
              Tap the bookmark icon on any interview question to keep it here.
            </EmptyState>
          ) : (
            <Card className="divide-y divide-border">
              {saved.slice(0, 5).map((q) => (
                <Link
                  key={q.id}
                  to={q.url}
                  className="block px-4 py-3 hover:bg-surface-2/60"
                >
                  <span className="line-clamp-2 text-sm font-medium">
                    {q.q}
                  </span>
                  <span className="text-xs text-fg-3">{q.context}</span>
                </Link>
              ))}
            </Card>
          )}
        </Section>
      </div>

      <div className="flex justify-end">
        <Button
          variant="ghost"
          className="text-xs"
          onClick={() => {
            if (
              window.confirm(
                "Reset all progress, bookmarks and quiz results? This cannot be undone.",
              )
            )
              actions.resetAll();
          }}
        >
          Reset all progress
        </Button>
      </div>
    </div>
  );
}
