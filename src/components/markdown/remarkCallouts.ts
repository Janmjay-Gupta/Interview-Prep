interface MdNode { type: string; value?: string; children?: MdNode[]; data?: Record<string, unknown> }

/** Turns GitHub-style `> [!TIP]` blockquotes into <aside data-callout="tip"> elements. */
export function remarkCallouts() {
  return (tree: MdNode) => {
    const walk = (node: MdNode) => {
      if (node.type === 'blockquote') {
        const para = node.children?.[0];
        const text = para?.type === 'paragraph' ? para.children?.[0] : undefined;
        if (text?.type === 'text' && text.value) {
          const m = /^\[!(\w+)\][ \t]*\n?/.exec(text.value);
          if (m) {
            text.value = text.value.slice(m[0].length);
            node.data = { ...node.data, hName: 'aside', hProperties: { 'data-callout': (m[1] ?? 'note').toLowerCase() } };
          }
        }
      }
      node.children?.forEach(walk);
    };
    walk(tree);
  };
}
