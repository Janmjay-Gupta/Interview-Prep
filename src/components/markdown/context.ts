import { createContext, useContext, isValidElement, type ReactNode } from 'react';

/** Identifies the page a piece of markdown lives on; used to key bookmarks, quiz answers and checklists. */
export const ScopeContext = createContext<{ scopeId: string }>({ scopeId: 'global' });
export const useScope = () => useContext(ScopeContext);

/** Flatten React children into plain text (for heading ids and checklist keys). */
export function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}
