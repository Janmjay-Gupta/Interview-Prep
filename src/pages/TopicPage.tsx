import { useEffect } from "react";
import { Link, useParams } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  HelpCircle,
  ListChecks,
} from "lucide-react";
import { FrequencyBadge } from "../components/Badges";
import { Markdown } from "../components/markdown/Markdown";
import { ScopeContext } from "../components/markdown/context";
import { Badge, Button, Segmented } from "../components/ui";
import { adjacentTopics, content } from "../lib/content";
import { useActiveHeading, useDocumentTitle } from "../lib/hooks";
import { quizScore } from "../lib/progress";
import { actions, useAppState, type TopicStatus } from "../lib/store";
import { cn } from "../lib/utils";
import NotFound from "./NotFound";

export default function TopicPage() {
  const { id = "" } = useParams();
  const topic = content.topicById.get(id);
  const state = useAppState();
  useDocumentTitle(topic?.title ?? "Not found");
  useEffect(() => {
    if (topic) actions.visitTopic(topic.id);
  }, [topic]);
  const toc = topic?.headings.filter((h) => h.depth === 2) ?? [];
  const activeId = useActiveHeading(toc.map((h) => h.id));
  if (!topic) return <NotFound what="topic" />;

  const subject = content.subjects.find((s) => s.id === topic.subject);
  const group = subject?.groups.find((g) => g.id === topic.group);
  const progress = state.topics[topic.id];
  const status: TopicStatus = progress?.status ?? "todo";
  const { prev, next } = adjacentTopics(topic);
  const score = quizScore(topic, state);

  return (
    <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-fg-3">
          <Link to={`/subject/${topic.subject}`} className="hover:text-fg">
            {subject?.title}
          </Link>
          <span aria-hidden> / </span>
          <span>{group?.title}</span>
        </nav>
        <header className="mb-8">
          <h1 className="text-[2.4rem] font-semibold leading-tight tracking-tight">
            {topic.title}
          </h1>
          <p className="mt-2 max-w-2xl text-[1.02rem] text-fg-2">
            {topic.summary}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-fg-3">
            <FrequencyBadge value={topic.frequency} />
            <Badge>{topic.level}</Badge>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" aria-hidden /> {topic.minutes} min read
            </span>
            {topic.questions.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <HelpCircle className="size-3" aria-hidden />{" "}
                {topic.questions.length} questions
              </span>
            )}
            {score.total > 0 && (
              <span className="inline-flex items-center gap-1">
                <ListChecks className="size-3" aria-hidden /> Quiz{" "}
                {score.correct}/{score.total} correct
              </span>
            )}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Segmented
              label="Topic status"
              value={status}
              onChange={(v) => actions.setTopicStatus(topic.id, v)}
              options={[
                { value: "todo", label: "To do" },
                { value: "in_progress", label: "In progress" },
                { value: "completed", label: "Completed" },
              ]}
            />
            <button
              type="button"
              aria-pressed={progress?.revise ?? false}
              onClick={() => actions.toggleRevise(topic.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                progress?.revise
                  ? "bg-warn-soft text-warn"
                  : "bg-surface-2 text-fg-3 hover:text-fg",
              )}
            >
              <Flag className="size-3.5" aria-hidden /> Revise later
            </button>
          </div>
        </header>

        <ScopeContext.Provider value={{ scopeId: topic.id }}>
          <article className="article">
            <Markdown>{topic.body}</Markdown>
          </article>
        </ScopeContext.Provider>

        <footer className="mt-14 border-t border-border pt-6">
          {status !== "completed" ? (
            <Button
              variant="primary"
              onClick={() => actions.setTopicStatus(topic.id, "completed")}
            >
              <CheckCircle2 className="size-4" aria-hidden /> Mark topic as
              completed
            </Button>
          ) : (
            <p className="inline-flex items-center gap-2 text-sm font-medium text-teal">
              <CheckCircle2 className="size-4" aria-hidden /> Completed
            </p>
          )}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {prev ? (
              <Link
                to={`/topic/${prev.id}`}
                className="rounded-xl border border-border bg-surface p-4 hover:border-border-strong"
              >
                <span className="flex items-center gap-1 text-xs text-fg-3">
                  <ArrowLeft className="size-3" aria-hidden /> Previous
                </span>
                <span className="font-medium">{prev.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link
                to={`/topic/${next.id}`}
                className="rounded-xl border border-border bg-surface p-4 text-right hover:border-border-strong"
              >
                <span className="flex items-center justify-end gap-1 text-xs text-fg-3">
                  Next <ArrowRight className="size-3" aria-hidden />
                </span>
                <span className="font-medium">{next.title}</span>
              </Link>
            ) : (
              <span />
            )}
          </div>
        </footer>
      </div>

      <aside aria-label="On this page" className="hidden xl:block">
        <div className="sticky top-24">
          <p className="mb-2 text-xs font-medium text-fg-3">On this page</p>
          <ul className="space-y-0.5 border-l border-border">
            {toc.map((h) => (
              <li key={h.id}>
                <a
                  href={`#${h.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document
                      .getElementById(h.id)
                      ?.scrollIntoView({ block: "start" });
                  }}
                  className={cn(
                    "-ml-px block border-l py-1 pl-3 text-[0.8rem] leading-snug transition-colors",
                    activeId === h.id
                      ? "border-accent font-medium text-accent-text"
                      : "border-transparent text-fg-3 hover:text-fg",
                  )}
                >
                  {h.text}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
