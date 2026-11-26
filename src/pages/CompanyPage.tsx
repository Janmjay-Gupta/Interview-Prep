import { NavLink, useParams } from 'react-router';
import { InlineSearch } from '../components/InlineSearch';
import { Markdown } from '../components/markdown/Markdown';
import { ScopeContext } from '../components/markdown/context';
import { Card, EmptyState, PageHeader } from '../components/ui';
import { content } from '../lib/content';
import { useDocumentTitle } from '../lib/hooks';
import { cn } from '../lib/utils';
import { Code2 } from 'lucide-react';
import NotFound from './NotFound';
import { ProblemRow } from './PracticePage';

export default function CompanyPage() {
  const { id = '', page } = useParams();
  const company = content.companyById.get(id);
  useDocumentTitle(company?.name ?? 'Not found');
  if (!company) return <NotFound what="company" />;
  const problems = content.problems.filter((p) => p.companies.includes(company.id));
  const current = page ?? company.pages[0]?.id;
  const doc = company.pages.find((p) => p.id === current);
  const showCoding = current === 'coding';
  const tabs = [...company.pages.map((p) => ({ id: p.id, title: p.title })), ...(problems.length ? [{ id: 'coding', title: 'Coding problems' }] : [])];

  return (
    <div>
      <PageHeader title={company.name} description={company.tagline} />
      <nav aria-label={`${company.name} sections`} className="mb-8 flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map((t) => (
          <NavLink key={t.id} to={`/company/${company.id}/${t.id}`} className={() => cn('-mb-px shrink-0 border-b-2 px-3.5 py-2 text-sm font-medium transition-colors', current === t.id ? 'border-accent text-accent-text' : 'border-transparent text-fg-3 hover:text-fg')}>
            {t.title}
          </NavLink>
        ))}
      </nav>
      <InlineSearch scope={company.name} scopeLabel={`${company.name} prep`} options={{ company: company.id }}>
        {() => showCoding ? (
          <Card className="divide-y divide-border">{problems.map((p) => <ProblemRow key={p.id} problem={p} />)}</Card>
        ) : doc ? (
          <ScopeContext.Provider value={{ scopeId: `company:${company.id}:${doc.id}` }}>
            <article className="article"><Markdown>{doc.body}</Markdown></article>
          </ScopeContext.Provider>
        ) : <EmptyState icon={Code2} title="That section doesn't exist">Pick a tab above.</EmptyState>}
      </InlineSearch>
    </div>
  );
}
