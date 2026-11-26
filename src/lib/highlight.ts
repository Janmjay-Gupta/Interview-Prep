import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import properties from 'highlight.js/lib/languages/properties';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('dockerfile', dockerfile);
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('properties', properties);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('yaml', yaml);

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Split highlighted HTML on newlines while keeping <span> nesting valid on every line. */
export function splitHighlightedLines(html: string): string[] {
  const lines: string[] = [];
  const stack: string[] = [];
  let cur = '';
  for (const tok of html.match(/<span[^>]*>|<\/span>|\n|[^<\n]+/g) ?? []) {
    if (tok === '\n') {
      lines.push(cur + '</span>'.repeat(stack.length));
      cur = stack.join('');
    } else if (tok.startsWith('<span')) { stack.push(tok); cur += tok; }
    else if (tok === '</span>') { stack.pop(); cur += tok; }
    else cur += tok;
  }
  lines.push(cur);
  return lines;
}

/** Highlight code and return one safe HTML string per line. */
export function highlightLines(code: string, lang: string): string[] {
  const text = code.replace(/\n$/, '');
  if (lang && hljs.getLanguage(lang)) {
    return splitHighlightedLines(hljs.highlight(text, { language: lang, ignoreIllegals: true }).value);
  }
  return text.split('\n').map(escapeHtml);
}

export function parseLineSet(spec: string | undefined): Set<number> {
  const out = new Set<number>();
  for (const part of (spec ?? '').split(',')) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part.trim());
    if (!m) continue;
    const a = Number(m[1]);
    const b = Number(m[2] ?? m[1]);
    for (let i = a; i <= b && i - a < 500; i++) out.add(i);
  }
  return out;
}

export interface CodeMeta { title?: string; highlight: Set<number>; run: boolean; noLines: boolean }

export function parseMeta(meta: string | undefined): CodeMeta {
  const m = meta ?? '';
  return {
    title: /title="([^"]*)"/.exec(m)?.[1],
    highlight: parseLineSet(/(?:highlight|hl)="([^"]*)"/.exec(m)?.[1]),
    run: /(^|\s)run(\s|$)/.test(m),
    noLines: /(^|\s)nolines(\s|$)/.test(m),
  };
}
