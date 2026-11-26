import { Link } from "react-router";
import { Bookmark, Flag, RotateCcw } from "lucide-react";
import { Markdown } from "../components/markdown/Markdown";
import { Badge, Card, EmptyState, PageHeader } from "../components/ui";
import { content } from "../lib/content";
import { useDocumentTitle } from "../lib/hooks";
import { revisionPending } from "../lib/progress";
import { actions, useAppState } from "../lib/store";
import type { IndexedQuestion } from "../lib/types";

function QuestionList({
  ids,
  onRemove,
  removeLabel,
}: {
  ids: string[];
  onRemove: (id: string) => void;
  removeLabel: string;
}) {
  const items = ids.flatMap((id) => {
    const q = content.questionById.get(id);
    return q ? [q] : [];
  });
  return (
    <div className="space-y-2.5">
      {items.map((q: IndexedQuestion) => (
        <details
          key={q.id}
          className="group rounded-xl border border-border bg-surface"
        >
          <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3">
            <span>
              <span className="block font-medium">{q.q}</span>
              <span className="text-xs text-fg-3">{q.context}</span>
            </span>
          </summary>
          <div className="border-t border-border px-4 py-4">
            <div className="article !max-w-none">
              <Markdown>{q.a}</Markdown>
            </div>
            <div className="mt-4 flex gap-4 text-sm">
              <Link
                to={q.url}
                className="font-medium text-accent-text hover:underline"
              >
                Open in context
              </Link>
              <button
                type="button"
                onClick={() => onRemove(q.id)}
                className="text-fg-3 hover:text-danger"
              >
                {removeLabel}
              </button>
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}

export default function SavedPage() {
  useDocumentTitle("Saved and revision");
  const state = useAppState();
  const bookmarks = Object.entries(state.bookmarks)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
  const difficult = Object.entries(state.difficult)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
  const revision = revisionPending(content, state);

  return (
    <div className="max-w-5xl space-y-12">
      <PageHeader
        title="Saved and revision"
        description="Everything you bookmarked, flagged as hard, or marked for another pass."
      />
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <Bookmark className="size-4" aria-hidden /> Bookmarked questions{" "}
          <Badge>{bookmarks.length}</Badge>
        </h2>
        {bookmarks.length ? (
          <QuestionList
            ids={bookmarks}
            onRemove={actions.toggleBookmark}
            removeLabel="Remove bookmark"
          />
        ) : (
          <EmptyState icon={Bookmark} title="No bookmarks yet">
            Use the bookmark icon on an interview question to save it here.
          </EmptyState>
        )}
      </section>
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <Flag className="size-4" aria-hidden /> Flagged as difficult{" "}
          <Badge>{difficult.length}</Badge>
        </h2>
        {difficult.length ? (
          <QuestionList
            ids={difficult}
            onRemove={actions.toggleDifficult}
            removeLabel="Remove flag"
          />
        ) : (
          <EmptyState icon={Flag} title="Nothing flagged">
            Flag questions that felt hard and revisit them before your
            interview.
          </EmptyState>
        )}
      </section>
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <RotateCcw className="size-4" aria-hidden /> Topics to revise{" "}
          <Badge>{revision.length}</Badge>
        </h2>
        {revision.length ? (
          <Card className="divide-y divide-border">
            {revision.map(({ topic, reason }) => (
              <Link
                key={topic.id}
                to={`/topic/${topic.id}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-surface-2/60"
              >
                <span className="font-medium">{topic.title}</span>
                <span className="text-xs text-fg-3">{reason}</span>
              </Link>
            ))}
          </Card>
        ) : (
          <EmptyState icon={RotateCcw} title="No topics to revise">
            Mark a topic with “Revise later”. Completed topics resurface after a
            week.
          </EmptyState>
        )}
      </section>
    </div>
  );
}
