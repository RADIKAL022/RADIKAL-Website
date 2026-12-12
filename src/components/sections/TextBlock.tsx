import { Icon } from '@/components/proto/Icon';
import { PendingLink } from '@/components/proto/PendingLink';
import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';
import type { LinkData } from '@/types/content';

import type { SectionProps } from './types';

/** Letters spaced across the width (MAPOU), set in large light type. */
function DisplayWord({ word }: { word: string }) {
  return (
    <p className="mapou-word" aria-hidden="true">
      {Array.from(word).map((letter, index) => (
        <span key={index}>{letter}</span>
      ))}
    </p>
  );
}

function ActionLink({
  link,
  note,
  className,
  arrow = false,
}: {
  link: LinkData;
  note: string | undefined;
  className: string;
  arrow?: boolean;
}) {
  const inner = (
    <>
      {link.label}
      {arrow ? <Icon name="arrow" /> : null}
    </>
  );
  return note ? (
    <PendingLink className={className} note={note}>
      {inner}
    </PendingLink>
  ) : (
    <SmartLink className={className} href={link.href}>
      {inner}
    </SmartLink>
  );
}

/** A heading with copy; sets of layouts reproduce the different text blocks of the design. */
export function TextBlock({
  section,
  headingLevel,
  headingId,
  context,
}: SectionProps<'textBlock'>) {
  const { layout, pending } = section;
  const tone = sectionClass(section.tone);
  const title = section.heading ? (
    <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
      {section.heading}
    </SectionTitle>
  ) : null;
  const button = section.button;
  const style = section.buttonStyle;
  const arrowLink = style === 'arrow' || (style === 'auto' && layout === 'overlap');
  const solid =
    style === 'solid' || (style === 'auto' && (layout === 'split' || layout === 'note'));
  const buttonClass = arrowLink ? 'link-arrow' : solid ? 'btn btn--solid' : 'btn btn--ghost';

  if (layout === 'intro') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-labelledby={section.heading ? headingId : undefined}
      >
        <div className="intro container">
          <div className="intro__title">
            {title}
            {section.subheading ? <h3 className="sub-title">{section.subheading}</h3> : null}
          </div>
          <div className="intro__body">
            {section.body ? <Rich source={section.body} pending={pending} /> : null}
          </div>
        </div>
      </section>
    );
  }

  if (layout === 'banner') {
    return section.image ? (
      <figure className="photo-band" id={section.anchor}>
        <Photo image={section.image} />
        {section.caption ? <figcaption className="caption">{section.caption}</figcaption> : null}
      </figure>
    ) : null;
  }

  if (layout === 'aside') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-labelledby={section.heading ? headingId : undefined}
      >
        <div className="wmu container">
          <div className="wmu__title">
            {title}
            {section.subheading ? <h3 className="sub-title">{section.subheading}</h3> : null}
          </div>
          <div className="wmu__body">
            {section.body ? <Rich source={section.body} pending={pending} /> : null}
          </div>
        </div>
      </section>
    );
  }

  if (layout === 'note') {
    return (
      <section
        className={sectionClass(section.tone, 'section--joined')}
        id={section.anchor}
        aria-labelledby={section.heading ? headingId : undefined}
      >
        <div className="container">
          <div className="saradi">
            {section.heading ? <h3 id={headingId}>{section.heading}</h3> : null}
            {section.body ? <Rich source={section.body} pending={pending} /> : null}
            {button ? (
              <p>
                <ActionLink
                  link={button}
                  note={section.buttonNote}
                  className={buttonClass}
                  arrow={arrowLink}
                />
              </p>
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  if (layout === 'identity') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-label={section.heading ?? context.pageTitle}
      >
        <div className="identity container">
          {section.image ? (
            <figure className="identity__photo">
              <Photo image={section.image} />
            </figure>
          ) : null}
          <div className="identity__text">
            {section.body ? <Rich source={section.body} /> : null}
          </div>
        </div>
      </section>
    );
  }

  if (layout === 'split') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-labelledby={section.heading ? headingId : undefined}
      >
        <div className="fellow container">
          {section.image ? (
            <figure className="fellow__photo">
              <Photo image={section.image} />
            </figure>
          ) : null}
          <div>
            {title}
            {section.subheading ? <h3 className="sub-title">{section.subheading}</h3> : null}
            {section.lead ? <Rich source={section.lead} paragraphClass="lead" /> : null}
            {section.body ? <Rich source={section.body} pending={pending} /> : null}
            {button ? (
              <ActionLink
                link={button}
                note={section.buttonNote}
                className={buttonClass}
                arrow={arrowLink}
              />
            ) : null}
          </div>
        </div>
      </section>
    );
  }

  if (layout === 'overlap') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-labelledby={section.heading ? headingId : undefined}
      >
        <div className="spread container">
          <div className={section.showBag && section.image ? 'spread__text' : undefined}>
            {title}
            {section.subheading ? <h3 className="sub-title">{section.subheading}</h3> : null}
            {section.lead ? <Rich source={section.lead} paragraphClass="lead" /> : null}
            {section.body ? (
              <Rich source={section.body} pending={pending} headingClass="spread__sub" />
            ) : null}
            {button && solid ? (
              <ActionLink
                link={button}
                note={section.buttonNote}
                className={buttonClass}
                arrow={arrowLink}
              />
            ) : button ? (
              <p>
                <ActionLink
                  link={button}
                  note={section.buttonNote}
                  className={buttonClass}
                  arrow={arrowLink}
                />
              </p>
            ) : null}
          </div>
          {!section.image && section.showBag ? (
            <figure className="spread__media" style={{ maxWidth: 360, justifySelf: 'center' }}>
              <Photo image={context.shop.bagImage} className="art" />
            </figure>
          ) : null}
          {section.image ? (
            <figure className="spread__media">
              <div className="spread__photo">
                <Photo image={section.image} />
              </div>
              {section.showBag ? (
                <div className="spread__bag">
                  <Photo image={context.shop.bagImage} className="art" />
                </div>
              ) : null}
              {section.caption ? (
                <figcaption className="caption">{section.caption}</figcaption>
              ) : null}
            </figure>
          ) : null}
        </div>
      </section>
    );
  }

  // prose, list, note: a heading and its copy
  return (
    <section
      className={tone}
      id={section.anchor}
      aria-labelledby={section.heading ? headingId : undefined}
    >
      <div
        className={layout === 'prose' ? 'prose container' : 'container'}
        style={section.align === 'center' ? { textAlign: 'center' } : undefined}
      >
        {section.display ? <DisplayWord word={section.display} /> : null}
        {section.eyebrow ? <p className="eyebrow">{section.eyebrow}</p> : null}
        {title}
        {section.subheading ? <h3 className="sub-title">{section.subheading}</h3> : null}
        {section.lead ? <Rich source={section.lead} paragraphClass="lead" /> : null}
        {section.body ? (
          <Rich
            source={section.body}
            pending={pending}
            {...(layout === 'list' ? { listClass: 'its-about initiative-list' } : {})}
          />
        ) : null}
        {button ? (
          <p>
            <ActionLink
              link={button}
              note={section.buttonNote}
              className={buttonClass}
              arrow={arrowLink}
            />
          </p>
        ) : null}
      </div>
    </section>
  );
}
