/**
 * A deliberately small Markdown parser for CMS copy. It supports exactly what the Decap
 * editor is configured to produce (paragraphs, bullet and numbered lists, links, bold, italic,
 * line breaks) and returns a tree that React renders without `dangerouslySetInnerHTML`,
 * so CMS content can never inject HTML or scripts.
 */

export type InlineNode =
  | { kind: 'text'; value: string }
  | { kind: 'strong'; children: InlineNode[] }
  | { kind: 'em'; children: InlineNode[] }
  | { kind: 'link'; href: string; children: InlineNode[] }
  | { kind: 'break' };

export type BlockNode =
  | { kind: 'paragraph'; children: InlineNode[] }
  | { kind: 'list'; ordered: boolean; items: InlineNode[][] };

const SAFE_HREF = /^(\/(?!\/)|https?:\/\/|mailto:|tel:|#)/i;
const BULLET = /^\s*[-*+]\s+/;
const NUMBERED = /^\s*\d+[.)]\s+/;

/** Returns true when `href` is a link target we are willing to render. */
export function isSafeHref(href: string): boolean {
  return SAFE_HREF.test(href.trim());
}

/** Parses Markdown into block nodes. */
export function parseMarkdown(source: string): BlockNode[] {
  const blocks: BlockNode[] = [];
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let paragraph: string[] = [];
  // Declared via `as` so TypeScript does not narrow it to `null` (the closures reassign it).
  let list = null as { ordered: boolean; items: string[] } | null;

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({ kind: 'paragraph', children: parseInline(paragraph.join('\n')) });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push({
        kind: 'list',
        ordered: list.ordered,
        items: list.items.map((item) => parseInline(item)),
      });
      list = null;
    }
  };

  for (const line of lines) {
    if (line.trim() === '') {
      flushParagraph();
      flushList();
      continue;
    }
    const ordered = NUMBERED.test(line);
    if (ordered || BULLET.test(line)) {
      flushParagraph();
      if (list?.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push(line.replace(ordered ? NUMBERED : BULLET, ''));
      continue;
    }
    if (list) {
      // A non-bullet line directly after a bullet continues that item.
      const last = list.items.length - 1;
      list.items[last] = `${list.items[last] ?? ''} ${line.trim()}`;
      continue;
    }
    paragraph.push(line.trim());
  }
  flushParagraph();
  flushList();
  return blocks;
}

/** Parses inline Markdown (links, bold, italic, hard line breaks). */
export function parseInline(source: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let text = '';
  let i = 0;

  const pushText = () => {
    if (text) {
      nodes.push({ kind: 'text', value: text });
      text = '';
    }
  };

  while (i < source.length) {
    const rest = source.slice(i);

    if (rest.startsWith('\\') && rest.length > 1) {
      text += rest.charAt(1);
      i += 2;
      continue;
    }

    if (rest.startsWith('\n')) {
      pushText();
      nodes.push({ kind: 'break' });
      i += 1;
      continue;
    }

    const link = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(rest);
    if (link) {
      const [match, label = '', href = ''] = link;
      pushText();
      if (isSafeHref(href)) {
        nodes.push({ kind: 'link', href, children: parseInline(label) });
      } else {
        nodes.push(...parseInline(label));
      }
      i += match.length;
      continue;
    }

    const strong = /^(\*\*|__)(?=\S)([\s\S]*?\S)\1/.exec(rest);
    if (strong) {
      pushText();
      nodes.push({ kind: 'strong', children: parseInline(strong[2] ?? '') });
      i += strong[0].length;
      continue;
    }

    const em = /^(\*|_)(?=\S)([\s\S]*?\S)\1(?![*_\w])/.exec(rest);
    // `_` only opens emphasis at a word boundary, so snake_case words stay literal.
    const prevIsWord = i > 0 && /\w/.test(source.charAt(i - 1));
    if (em && !(em[1] === '_' && prevIsWord)) {
      pushText();
      nodes.push({ kind: 'em', children: parseInline(em[2] ?? '') });
      i += em[0].length;
      continue;
    }

    text += rest.charAt(0);
    i += 1;
  }
  pushText();
  return nodes;
}

/** Plain-text version of Markdown (for meta descriptions and JSON-LD). */
export function markdownToPlainText(source: string): string {
  const inlineText = (nodes: InlineNode[]): string =>
    nodes
      .map((node) => {
        switch (node.kind) {
          case 'text':
            return node.value;
          case 'break':
            return ' ';
          case 'strong':
          case 'em':
          case 'link':
            return inlineText(node.children);
        }
      })
      .join('');
  return parseMarkdown(source)
    .map((block) =>
      block.kind === 'paragraph'
        ? inlineText(block.children)
        : block.items.map((item) => inlineText(item)).join(' '),
    )
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
