import { useParams } from 'react-router';
import { InlineSearch } from '../components/InlineSearch';
import { TopicCard } from '../components/TopicCard';
import { PageHeader, ProgressBar } from '../components/ui';
import { content, topicsOf } from '../lib/content';
import { useDocumentTitle } from '../lib/hooks';
import { useAppState } from '../lib/store';
import NotFound from './NotFound';

export default function SubjectPage() {
  const { id = '' } = useParams();
  const subject = content.subjects.find((s) => s.id === id);
  const state = useAppState();
  useDocumentTitle(subject?.title ?? 'Not found');
  if (!subject) return <NotFound what="subject" />;
  const list = topicsOf(id);
  const done = list.filter((t) => state.topics[t.id]?.status === 'completed').length;

  return (
    <div>
      <PageHeader title={subject.title} description={subject.description} />
      <div className="mb-8 max-w-xl">
        <div className="mb-1.5 flex justify-between text-xs text-fg-2"><span>{done} of {list.length} topics completed</span></div>
        <ProgressBar value={done} max={list.length} label={`${subject.title} progress`} />
      </div>
      <InlineSearch scope={subject.title} scopeLabel={subject.title} options={{ subject: id }}>
        {() => (
          <div className="space-y-9">
            {subject.groups.map((g) => {
              const inGroup = list.filter((t) => t.group === g.id);
              if (!inGroup.length) return null;
              return (
                <section key={g.id} aria-labelledby={`g-${g.id}`}>
                  <h2 id={`g-${g.id}`} className="mb-3 text-base font-semibold tracking-tight">{g.title}</h2>
                  <div className="grid gap-3 sm:grid-cols-2">{inGroup.map((t) => <TopicCard key={t.id} topic={t} />)}</div>
                </section>
              );
            })}
          </div>
        )}
      </InlineSearch>
    </div>
  );
}
