import Link from 'next/link';

import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { SmartLink } from '@/components/ui/SmartLink';

import type { SectionProps } from './types';

/**
 * Page header: a photograph with the title over it. `cover` is the large home page version with
 * the logo; everything else is the standard page header with the breadcrumb.
 */
export function Hero({ section, headingId, context }: SectionProps<'hero'>) {
  const { site, pageTitle } = context;
  const picture = section.image ? (
    <div data-parallax-layer>
      <Photo image={section.image} decorative={!context.previewing} priority />
    </div>
  ) : null;

  if (section.presentation === 'cover') {
    return (
      <header className="home-hero" id={section.anchor} data-parallax="0.18">
        {picture}
        <div className="container">
          {section.showLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="home-hero__logo"
              src={site.logoLight.src}
              alt={site.logoLight.alt}
              width={240}
              height={200}
            />
          ) : null}
          <h1 className="home-hero__title" id={headingId}>
            <NoBreakDash text={section.heading} />
          </h1>
          {section.body ? (
            <div className="home-hero__lead">
              <Rich source={section.body} />
            </div>
          ) : null}
          {section.button ? (
            <SmartLink className="btn btn--solid" href={section.button.href}>
              {section.button.label}
            </SmartLink>
          ) : null}
        </div>
      </header>
    );
  }

  return (
    <header className="page-hero" id={section.anchor} data-parallax="0.15">
      {picture ?? <div data-parallax-layer style={{ background: 'var(--cocoa)' }} />}
      <div className="container">
        <nav aria-label="Breadcrumb">
          <ol className="crumbs">
            <li>
              <Link href="/">{site.ui.breadcrumbHome}</Link>
            </li>
            {section.crumbs.map((crumb) => (
              <li key={crumb.label}>
                {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : crumb.label}
              </li>
            ))}
            <li aria-current="page">{pageTitle}</li>
          </ol>
        </nav>
        <h1 id={headingId}>{section.heading}</h1>
        {section.body ? <Rich source={section.body} /> : null}
      </div>
    </header>
  );
}

/** Keeps a hyphenated brand word such as RADIKAL-Y on one line, as the design does. */
function NoBreakDash({ text }: { text: string }) {
  const parts = text.split(/(\S*RADIKAL-Y\S*)/);
  return (
    <>
      {parts.map((part, index) =>
        part.includes('RADIKAL-Y') ? (
          <span key={index} style={{ whiteSpace: 'nowrap' }}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
