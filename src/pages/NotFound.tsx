import { Link } from 'react-router';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui';
import { useDocumentTitle } from '../lib/hooks';

export default function NotFound({ what = 'page' }: { what?: string }) {
  useDocumentTitle('Not found');
  return (
    <div className="mx-auto max-w-lg pt-10">
      <EmptyState icon={Compass} title={`That ${what} doesn't exist`}>
        The link may be outdated. <Link to="/" className="font-medium text-accent-text underline underline-offset-2">Back to the dashboard</Link>, or press <kbd className="font-mono">⌘K</kbd> to search.
      </EmptyState>
    </div>
  );
}
