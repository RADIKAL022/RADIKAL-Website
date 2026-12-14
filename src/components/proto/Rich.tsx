import { Fragment, type ReactNode } from 'react';

import { SmartLink } from '@/components/ui/SmartLink';
import { type InlineNode, parseMarkdown } from '@/lib/markdown';

interface RichProps {
  source: string;
  /** Marks paragraphs as copy still to be supplied (muted style). */
  pending?: boolean;
  /** Class for "#"/"##" headings. */
  headingClass?: string;
  /** Element for "#"/"##" headings (h3 by default, so a section's own title stays the only h2). */
  headingTag?: 'h2' | 'h3';
  listClass?: string;
  paragraphClass?: string;
}

/** CMS Markdown rendered with the prototype's plain markup (no utility classes). */
export function Rich({
  source,
  pending = false,
  headingClass = 'sub-title',
  headingTag = 'h3',
  listClass,
  paragraphClass,
}: RichProps) {
  const pClass =
    [pending ? 'is-pending' : '', paragraphClass ?? ''].filter(Boolean).join(' ') || undefined;
  return (
    <>
      {parseMarkdown(source).map((block, index) => {
        if (block.kind === 'paragraph') {
          return (
            <p key={index} className={pClass}>
              {inline(block.children)}
            </p>
          );
        }
        if (block.kind === 'heading') {
          const Tag = block.level <= 2 ? headingTag : 'h4';
          return (
            <Tag key={index} className={block.level <= 2 ? headingClass || undefined : undefined}>
              {inline(block.children)}
            </Tag>
          );
        }
        if (block.kind === 'quote') {
          return (
            <blockquote key={index}>
              <p>{inline(block.children)}</p>
            </blockquote>
          );
        }
        const List = block.ordered ? 'ol' : 'ul';
        return (
          <List key={index} className={listClass}>
            {block.items.map((item, i) => {
              const meta = block.itemBlocks?.[i];
              const content = inline(item);
              if (meta?.kind === 'heading') {
                const Tag = meta.level <= 2 ? headingTag : 'h4';
                return (
                  <li key={i}>
                    <Tag className={meta.level <= 2 ? headingClass || undefined : undefined}>
                      {content}
                    </Tag>
                  </li>
                );
              }
              if (meta?.kind === 'quote') {
                return (
                  <li key={i}>
                    <blockquote>
                      <p>{content}</p>
                    </blockquote>
                  </li>
                );
              }
              return <li key={i}>{content}</li>;
            })}
          </List>
        );
      })}
    </>
  );
}

/** Inline-only rendering (for one-line fields that may contain bold text or links). */
export function RichInline({ source }: { source: string }) {
  const blocks = parseMarkdown(source);
  return (
    <>
      {blocks.map((block, index) => (
        <Fragment key={index}>
          {block.kind === 'list' ? null : inline(block.children)}
          {index < blocks.length - 1 ? <br /> : null}
        </Fragment>
      ))}
    </>
  );
}

function inline(nodes: InlineNode[]): ReactNode {
  return nodes.map((node, index) => {
    switch (node.kind) {
      case 'text':
        return <Fragment key={index}>{node.value}</Fragment>;
      case 'break':
        return <br key={index} />;
      case 'strong':
        return <strong key={index}>{inline(node.children)}</strong>;
      case 'em':
        return <em key={index}>{inline(node.children)}</em>;
      case 'link':
        return (
          <SmartLink key={index} href={node.href}>
            {inline(node.children)}
          </SmartLink>
        );
    }
  });
}
