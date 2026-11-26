import { Children, isValidElement, memo, type ComponentProps, type ReactNode } from 'react';
import ReactMarkdown, { type Components, type ExtraProps } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link } from 'react-router';
import { actions, useAppState } from '../../lib/store';
import { hashId, slugify } from '../../lib/utils';
import { Callout } from './Callout';
import { CodeBlock, OutputBlock } from './CodeBlock';
import { Mermaid } from './Mermaid';
import { QABlock } from './QABlock';
import { QuizBlock } from './QuizBlock';
import { Widget } from './Widget';
import { textOf, useScope } from './context';
import { remarkCallouts } from './remarkCallouts';

type HastNode = NonNullable<ExtraProps['node']>;

function codeInfo(node: HastNode | undefined): { lang: string; meta: string; code: string } {
  const code = node?.children?.[0];
  if (!code || code.type !== 'element') return { lang: '', meta: '', code: '' };
  const cls = Array.isArray(code.properties?.className) ? code.properties.className.map(String) : [];
  const lang = (cls.find((c) => c.startsWith('language-')) ?? '').replace('language-', '');
  const meta = typeof code.data === 'object' && code.data && 'meta' in code.data ? String((code.data as { meta?: string }).meta ?? '') : '';
  const text = code.children.map((c) => (c.type === 'text' ? c.value : '')).join('');
  return { lang, meta, code: text };
}

function Pre({ node }: ComponentProps<'pre'> & ExtraProps) {
  const { lang, meta, code } = codeInfo(node);
  switch (lang) {
    case 'qa': return <QABlock code={code} />;
    case 'quiz': return <QuizBlock code={code} />;
    case 'mermaid': return <Mermaid code={code} />;
    case 'widget': return <Widget name={code} />;
    case 'output': return <OutputBlock code={code} />;
    default: return <CodeBlock code={code} lang={lang} meta={meta} />;
  }
}

const heading = (Tag: 'h2' | 'h3' | 'h4') =>
  function Heading({ children }: { children?: ReactNode }) {
    return <Tag id={slugify(textOf(children))}>{children}</Tag>;
  };

function Anchor({ href, children }: ComponentProps<'a'> & ExtraProps) {
  if (href?.startsWith('/')) return <Link to={href}>{children}</Link>;
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}

function ListItem({ className, children }: ComponentProps<'li'> & ExtraProps) {
  const { scopeId } = useScope();
  const { checks } = useAppState();
  const isTask = typeof className === 'string' && className.includes('task-list-item');
  if (!isTask) return <li className={className}>{children}</li>;
  const rest = Children.toArray(children).filter((c) => !(isValidElement(c) && c.type === 'input'));
  const key = `${scopeId}:chk:${hashId(textOf(rest))}`;
  const checked = checks[key] === true;
  return (
    <li className={className}>
      <label className="flex cursor-pointer items-start gap-2.5">
        <input type="checkbox" checked={checked} onChange={(e) => actions.setCheck(key, e.target.checked)} className="mt-1.5 size-4 shrink-0 cursor-pointer rounded accent-[var(--accent)]" />
        <span className={checked ? 'text-fg-3 line-through decoration-fg-3/50' : ''}>{rest}</span>
      </label>
    </li>
  );
}

function Aside(props: ComponentProps<'aside'> & ExtraProps & { 'data-callout'?: string }) {
  return <Callout kind={props['data-callout'] ?? 'note'}>{props.children}</Callout>;
}

const components: Components = {
  h2: heading('h2'), h3: heading('h3'), h4: heading('h4'),
  pre: Pre, a: Anchor, li: ListItem, aside: Aside,
  table: ({ children }) => <div className="overflow-x-auto rounded-xl border border-border bg-surface"><table>{children}</table></div>,
};

export const Markdown = memo(function Markdown({ children }: { children: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm, remarkCallouts]} components={components}>{children}</ReactMarkdown>;
});
