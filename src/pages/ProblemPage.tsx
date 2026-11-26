import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ArrowRight, ChevronDown, Lightbulb } from "lucide-react";
import { DifficultyBadge, FrequencyBadge } from "../components/Badges";
import { Markdown } from "../components/markdown/Markdown";
import { ScopeContext } from "../components/markdown/context";
import { Badge, Segmented } from "../components/ui";
import { adjacentProblems, content } from "../lib/content";
import { useDocumentTitle } from "../lib/hooks";
import { actions, useAppState, type ProblemStatus } from "../lib/store";
import { cn } from "../lib/utils";
import NotFound from "./NotFound";

function Reveal({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-border bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium hover:text-accent-text"
      >
        {icon}
        <span className="flex-1">{label}</span>
        <span className="text-xs font-normal text-fg-3">
          {open ? "Hide" : "Show"}
        </span>
        <ChevronDown
          className={cn(
            "size-4 text-fg-3 transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      {open && (
        <div className="article anim-fade !max-w-none border-t border-border px-4 py-4">
          {children}
        </div>
      )}
    </div>
  );
}

const hintItems = (text: string): string[] =>
  text
    .split("\n")
    .filter((l) => /^\s*(\d+\.|-)\s+/.test(l))
    .map((l) => l.replace(/^\s*(\d+\.|-)\s+/, ""));

export default function ProblemPage() {
  const { id = "" } = useParams();
  const problem = content.problemById.get(id);
  const { problems } = useAppState();
  useDocumentTitle(problem?.title ?? "Not found");
  if (!problem) return <NotFound what="problem" />;
  const s = problem.sections;
  const status = problems[problem.id] ?? "todo";
  const { prev, next } = adjacentProblems(problem.id);
  const hints = hintItems(s["hints"] ?? "");

  return (
    <ScopeContext.Provider value={{ scopeId: `problem:${problem.id}` }}>
      <div className="max-w-5xl">
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-fg-3">
          <Link to="/practice" className="hover:text-fg">
            Coding practice
          </Link>
          <span aria-hidden> / </span>
          <span>{problem.pattern}</span>
        </nav>
        <header className="mb-8">
          <h1 className="text-[2.4rem] font-semibold leading-tight tracking-tight">
            {problem.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <DifficultyBadge value={problem.difficulty} />
            <FrequencyBadge value={problem.frequency} />
            <Badge>{problem.pattern}</Badge>
            {problem.companies.map((c) => (
              <Link key={c} to={`/company/${c}`}>
                <Badge tone="teal">
                  {content.companyById.get(c)?.name ?? c}
                </Badge>
              </Link>
            ))}
          </div>
          <div className="mt-4">
            <Segmented<ProblemStatus>
              label="Problem status"
              value={status}
              onChange={(v) => actions.setProblemStatus(problem.id, v)}
              options={[
                { value: "todo", label: "Not started" },
                { value: "attempted", label: "Attempted" },
                { value: "solved", label: "Solved" },
              ]}
            />
          </div>
        </header>

        <div className="article space-y-6">
          <section>
            <h2>Problem</h2>
            <Markdown>{s["problem"] ?? ""}</Markdown>
          </section>
          <section>
            <h2>Examples</h2>
            <Markdown>{s["examples"] ?? ""}</Markdown>
          </section>
          <section>
            <h2>Constraints</h2>
            <Markdown>{s["constraints"] ?? ""}</Markdown>
          </section>
        </div>

        <div className="mt-10 space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">
            Work through it
          </h2>
          <p className="text-sm text-fg-2">
            Open one hint at a time. Only open the solution after you have
            written your own attempt.
          </p>
          {hints.length ? (
            hints.map((h, i) => (
              <Reveal
                key={i}
                label={`Hint ${i + 1}`}
                icon={<Lightbulb className="size-4 text-warn" aria-hidden />}
              >
                <Markdown>{h}</Markdown>
              </Reveal>
            ))
          ) : (
            <Reveal label="Hints">
              <Markdown>{s["hints"] ?? ""}</Markdown>
            </Reveal>
          )}
          <Reveal label="Step-by-step approach">
            <Markdown>{s["approach"] ?? ""}</Markdown>
          </Reveal>
          {s["brute force"] && (
            <Reveal label="Brute-force solution">
              <Markdown>{s["brute force"]}</Markdown>
            </Reveal>
          )}
          <Reveal label="Optimized solution">
            <Markdown>{s["optimized solution"] ?? ""}</Markdown>
          </Reveal>
          <Reveal label="Time and space complexity">
            <Markdown>{s["complexity"] ?? ""}</Markdown>
          </Reveal>
          <Reveal label="Edge cases to test">
            <Markdown>{s["edge cases"] ?? ""}</Markdown>
          </Reveal>
        </div>

        <footer className="mt-12 grid gap-3 border-t border-border pt-6 sm:grid-cols-2">
          {prev ? (
            <Link
              to={`/practice/${prev.id}`}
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
              to={`/practice/${next.id}`}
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
        </footer>
      </div>
    </ScopeContext.Provider>
  );
}
