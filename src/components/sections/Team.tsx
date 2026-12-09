'use client';

import { Panel, useDisclosure } from '@/components/proto/Disclosure';
import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { cx } from '@/lib/cx';
import type { SectionOf } from '@/types/content';

import type { SectionProps } from './types';

type Member = SectionOf<'team'>['members'][number];

const initialsOf = (name: string) =>
  /pending/i.test(name)
    ? '?'
    : name
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join('');

function MemberCard({
  member,
  openLabel,
  emptyBio,
}: {
  member: Member;
  openLabel: string;
  emptyBio: string;
}) {
  const { open, toggle, panelId } = useDisclosure();
  return (
    <div className={cx('squad__card', open && 'is-open')}>
      {member.image ? (
        <Photo image={member.image} className="squad__photo" />
      ) : (
        <div className="squad__avatar" aria-hidden="true">
          {initialsOf(member.name)}
        </div>
      )}
      <h3>{member.name}</h3>
      <p className="squad__role">{member.role}</p>
      <button
        className="btn btn--ghost btn--small"
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        {openLabel}
      </button>
      <Panel id={panelId} open={open}>
        {member.bio ? <Rich source={member.bio} /> : <p className="pending">{emptyBio}</p>}
      </Panel>
    </div>
  );
}

/** The people behind RADIKAL; each short bio opens under the name. */
export function Team({ section, headingLevel, headingId }: SectionProps<'team'>) {
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
          {section.heading}
        </SectionTitle>
        <div className="squad">
          {section.members.map((member, index) => (
            <MemberCard
              key={`${member.name}-${index}`}
              member={member}
              openLabel={section.openLabel ?? 'Open bio'}
              emptyBio={section.emptyBio ?? 'Bio pending: RADIKAL to supply.'}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
