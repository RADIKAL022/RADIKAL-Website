import type { SectionProps } from './types';

/** Dark strip naming the family of brands. */
export function FamilyBar({ section, headingId }: SectionProps<'familyBar'>) {
  return (
    <section className="family" id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <h2 className="family__title" id={headingId}>
          RADIKAL <span>|</span> {section.title}
        </h2>
        <ul>
          {section.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
