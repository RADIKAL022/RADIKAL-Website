import { Fragment, type ReactNode } from 'react';

import { TONES } from '@/lib/design/tones';
import { type InlineNode, parseMarkdown } from '@/lib/markdown';
import type { Tone } from '@/types/content';

import { SmartLink } from './SmartLink';

interface MarkdownProps {
  source: string;
  tone: Tone;
  className?: string;
}

/** Renders CMS Markdown as React elements (never raw HTML). */
export function Markdown({ source, tone, className = '' }: MarkdownProps) {
  const linkClass = TONES[tone].link;
  return (
    <div className={`space-y-5 ${className}`}>
      {parseMarkdown(source).map((block, index) => {
        if (block.kind === 'paragraph') {
          return <p key={index}>{renderInline(block.children, linkClass)}</p>;
        }
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag
            key={index}
            className={`space-y-2 pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'}`}
          >
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{renderInline(item, linkClass)}</li>
            ))}
          </ListTag>
        );
      })}
    </div>
  );
}

function renderInline(nodes: InlineNode[], linkClass: string): ReactNode {
  return nodes.map((node, index) => {
    switch (node.kind) {
      case 'text':
        return <Fragment key={index}>{node.value}</Fragment>;
      case 'break':
        return <br key={index} />;
      case 'strong':
        return <strong key={index}>{renderInline(node.children, linkClass)}</strong>;
      case 'em':
        return <em key={index}>{renderInline(node.children, linkClass)}</em>;
      case 'link':
        return (
          <SmartLink key={index} href={node.href} className={linkClass}>
            {renderInline(node.children, linkClass)}
          </SmartLink>
        );
    }
  });
}
