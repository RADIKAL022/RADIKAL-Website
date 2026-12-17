import { Fragment, type ReactNode } from 'react';

import { visibleSections } from '@/lib/content/subscription-visibility';
import type { Section, SectionType } from '@/types/content';

import { SECTION_REGISTRY } from './registry';
import type { SectionComponent, SectionContext } from './types';

interface SectionRendererProps {
  sections: readonly Section[];
  context: SectionContext;
  /** Optional wrapper around each rendered section (the CMS live preview adds edit controls). */
  wrap?: (rendered: ReactNode, section: Section, index: number) => ReactNode;
}

/**
 * Renders a page's ordered list of sections. The first section's heading becomes the page's
 * single h1; all others start at h2.
 */
export function SectionRenderer({ sections, context, wrap }: SectionRendererProps) {
  return visibleSections(sections).map((section, index) => {
    const Component = getSectionComponent(section.type);
    const rendered = (
      <Component
        key={`${section.type}-${index}`}
        section={section}
        headingLevel={index === 0 ? 1 : 2}
        headingId={`section-${index}-heading`}
        isFirst={index === 0}
        context={context}
      />
    );
    return wrap ? (
      <Fragment key={`${section.type}-${index}`}>{wrap(rendered, section, index)}</Fragment>
    ) : (
      rendered
    );
  });
}

/**
 * Looks up a section component. TypeScript cannot correlate `section.type` with the union
 * member inside `.map`, so the lookup is widened once here; the registry itself stays exhaustive
 * and each component is only ever called with its own section type.
 */
function getSectionComponent(type: SectionType): SectionComponent<SectionType> {
  return SECTION_REGISTRY[type] as SectionComponent<SectionType>;
}
