import type { Element, Root, RootContent } from 'hast';

/** Blocks that are useful anchors when mapping a source line to the preview. */
const BLOCK_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'blockquote',
  'pre',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr',
  'img',
  'dl',
  'dt',
  'dd',
]);

function mark(node: RootContent) {
  if (node.type !== 'element') return;
  const element: Element = node;
  const line = element.position?.start.line;
  if (line && BLOCK_TAGS.has(element.tagName)) {
    element.properties = { ...element.properties, 'data-source-line': line };
  }
  element.children.forEach(mark);
}

/** Adds the Markdown source line number to rendered block elements. */
export function rehypeSourceLines() {
  return (tree: Root) => {
    tree.children.forEach(mark);
  };
}
