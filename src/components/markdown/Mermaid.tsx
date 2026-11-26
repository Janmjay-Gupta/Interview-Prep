import { useEffect, useId, useState } from 'react';
import { useTheme } from '../../lib/theme';

const palettes = {
  light: { primaryColor: '#ecebfb', primaryBorderColor: '#5457c9', primaryTextColor: '#1c1c1e', lineColor: '#85827b', secondaryColor: '#e2f1ee', tertiaryColor: '#f6f5f2', noteBkgColor: '#faf0dc', noteTextColor: '#1c1c1e', actorBkg: '#ecebfb', actorBorder: '#5457c9', signalColor: '#55534e', signalTextColor: '#1c1c1e' },
  dark: { primaryColor: '#25254a', primaryBorderColor: '#8e91f2', primaryTextColor: '#ededf0', lineColor: '#85858f', secondaryColor: '#17302d', tertiaryColor: '#1a1a1d', noteBkgColor: '#34291a', noteTextColor: '#ededf0', actorBkg: '#25254a', actorBorder: '#8e91f2', signalColor: '#b4b4bc', signalTextColor: '#ededf0' },
};

export function Mermaid({ code }: { code: string }) {
  const { resolved } = useTheme();
  const uid = 'mmd' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const mermaid = (await import('mermaid')).default;
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', fontFamily: 'Inter Variable, system-ui, sans-serif', themeVariables: palettes[resolved], flowchart: { curve: 'basis', htmlLabels: true } });
        const out = await mermaid.render(uid, code);
        if (!cancelled) { setSvg(out.svg); setError(null); }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Diagram failed to render');
      }
    })();
    return () => { cancelled = true; };
  }, [code, resolved, uid]);

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm">
        <p className="font-medium text-danger">Diagram could not be rendered.</p>
        <pre className="mt-2 overflow-x-auto font-mono text-xs text-fg-2">{code}</pre>
      </div>
    );
  }
  if (!svg) return <div className="h-40 animate-pulse rounded-xl bg-surface-2" role="status" aria-label="Loading diagram" />;
  return <figure className="overflow-x-auto rounded-xl border border-border bg-surface p-4 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}
