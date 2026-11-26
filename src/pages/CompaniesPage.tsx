import { Link } from 'react-router';
import { ArrowRight, Building2 } from 'lucide-react';
import { Card, EmptyState, PageHeader } from '../components/ui';
import { content } from '../lib/content';
import { useDocumentTitle } from '../lib/hooks';
import { plural } from '../lib/utils';

export default function CompaniesPage() {
  useDocumentTitle('Company preparation');
  return (
    <div>
      <PageHeader title="Company preparation" description="Round-wise preparation, reported questions and revision checklists, kept separate from general topics." />
      {content.companies.length === 0 ? (
        <EmptyState icon={Building2} title="No companies yet">Add a folder under <code className="font-mono">src/content/companies/</code> to create one.</EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {content.companies.map((c) => (
            <Link key={c.id} to={`/company/${c.id}`}>
              <Card className="h-full p-5 transition-colors hover:border-border-strong">
                <div className="flex items-center justify-between"><h2 className="text-lg font-semibold tracking-tight">{c.name}</h2><ArrowRight className="size-4 text-fg-3" aria-hidden /></div>
                <p className="mt-1 text-sm text-fg-2">{c.tagline}</p>
                <p className="mt-3 text-xs text-fg-3">{plural(c.pages.length, 'page')} · {plural(c.pages.reduce((n, p) => n + p.questions.length, 0), 'reported question')} · {plural(content.problems.filter((p) => p.companies.includes(c.id)).length, 'coding problem')}</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
