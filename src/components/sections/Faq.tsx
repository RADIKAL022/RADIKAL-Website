import { Disclosure } from '@/components/proto/DisclosureItems';
import { Rich } from '@/components/proto/Rich';
import { sectionClass } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';
import type { SectionOf } from '@/types/content';

import type { SectionProps } from './types';

type FaqItem = SectionOf<'faq'>['items'][number];

/** Questions in two columns of groups; each answer opens under its question. */
export function Faq({ section }: SectionProps<'faq'>) {
  const groups: { title: string | undefined; items: FaqItem[] }[] = [];
  for (const item of section.items) {
    const last = groups[groups.length - 1];
    const existing = groups.find((g) => g.title === item.group);
    if (existing) existing.items.push(item);
    else if (last && !item.group && !last.title) last.items.push(item);
    else groups.push({ title: item.group, items: [item] });
  }
  return (
    <section
      className={sectionClass(section.tone)}
      id={section.anchor}
      aria-label={section.heading}
    >
      <div className="container">
        {section.intro ? <Rich source={section.intro} paragraphClass="lead" /> : null}
        <div className="faq-wrap">
          {groups.map((group, gi) => (
            <section className="faq-group" key={group.title ?? gi}>
              {group.title ? <h2 className="faq-group__title">{group.title}</h2> : null}
              <div className="faq-list">
                {group.items.map((item) => (
                  <Disclosure key={item.question} title={item.question}>
                    <Rich source={item.answer} pending={item.pending} />
                  </Disclosure>
                ))}
              </div>
            </section>
          ))}
        </div>
        {section.closingText ? (
          <p style={{ marginTop: 30 }}>
            {section.closingText}{' '}
            {section.closingLink ? (
              <SmartLink className="link-arrow" href={section.closingLink.href}>
                {section.closingLink.label}
              </SmartLink>
            ) : null}
          </p>
        ) : null}
      </div>
    </section>
  );
}
