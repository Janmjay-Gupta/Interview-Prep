import { memo, useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { highlightLines, parseMeta } from '../../lib/highlight';
import { cn } from '../../lib/utils';

const LANG_LABEL: Record<string, string> = { java: 'Java', typescript: 'TypeScript', ts: 'TypeScript', sql: 'SQL', yaml: 'YAML', yml: 'YAML', bash: 'Shell', sh: 'Shell', json: 'JSON', xml: 'XML', html: 'HTML', properties: 'Properties', dockerfile: 'Dockerfile', text: 'Text' };

export const CodeBlock = memo(function CodeBlock({ code, lang, meta }: { code: string; lang: string; meta?: string }) {
  const [copied, setCopied] = useState(false);
  const info = useMemo(() => parseMeta(meta), [meta]);
  const lines = useMemo(() => highlightLines(code, lang), [code, lang]);
  const showNumbers = !info.noLines && lines.length > 4;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code.replace(/\n$/, ''));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard may be blocked; ignore */ }
  };

  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-[var(--code-bg)]">
      <figcaption className="flex items-center justify-between border-b border-border px-3 py-1.5 text-xs text-fg-3">
        <span className="flex items-center gap-2 font-mono">
          {info.title ?? LANG_LABEL[lang] ?? (lang || 'Code')}
          {info.run && <span className="rounded bg-teal-soft px-1.5 py-px font-sans text-[0.68rem] font-medium text-teal">compiles and runs as-is</span>}
        </span>
        <button type="button" onClick={copy} aria-label="Copy code" className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-surface-2 hover:text-fg">
          {copied ? <><Check className="size-3.5 text-teal" aria-hidden /> Copied</> : <><Copy className="size-3.5" aria-hidden /> Copy</>}
        </button>
      </figcaption>
      <div className="overflow-x-auto py-3">
        <pre className="m-0 w-max min-w-full font-mono text-[0.82rem] leading-[1.65]" tabIndex={0}>
          <code className="hljs block">
            {lines.map((html, i) => (
              <span key={i} className={cn('code-line', info.highlight.has(i + 1) && 'is-hl')}>
                {showNumbers ? <span className="code-ln" aria-hidden>{i + 1}</span> : <span className="inline-block w-4" aria-hidden />}
                <span dangerouslySetInnerHTML={{ __html: html || ' ' }} />
              </span>
            ))}
          </code>
        </pre>
      </div>
    </figure>
  );
});

export function OutputBlock({ code }: { code: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-teal/30 bg-teal-soft/60">
      <div className="border-b border-teal/20 px-3 py-1 text-xs font-medium text-teal">Expected output</div>
      <pre className="m-0 overflow-x-auto px-4 py-3 font-mono text-[0.82rem] leading-[1.6] text-fg" tabIndex={0}>{code.replace(/\n$/, '')}</pre>
    </div>
  );
}
