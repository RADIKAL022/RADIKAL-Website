import { sectionClass } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';

import type { SectionProps } from './types';

/** A row of large links (Invest, Volunteer, Learn More). */
export function LinkList({ section }: SectionProps<'linkList'>) {
  return (
    <section
      className={sectionClass(section.tone, 'quicklinks')}
      id={section.anchor}
      aria-label={section.label}
    >
      <div className="container">
        <ul className="quicklinks__list">
          {section.items.map((item) => (
            <li key={item.label}>
              <SmartLink href={item.href}>{item.label}</SmartLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
