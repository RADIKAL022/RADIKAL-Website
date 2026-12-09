import Link from 'next/link';

import { Icon, type IconName } from '@/components/proto/Icon';
import { NewsletterForm } from '@/components/proto/NewsletterForm';
import { PendingLink } from '@/components/proto/PendingLink';
import { SocialLinks } from '@/components/proto/SocialLinks';
import type { Site } from '@/types/content';

/** Footer: newsletter, link columns, logo, social icons, copyright and contact line. */
export function SiteFooter({ site }: { site: Site }) {
  const n = site.footer.newsletter;
  const { contact, footer } = site;
  const tel = `tel:${contact.phone.replace(/[^+\d]/g, '')}`;
  return (
    <footer className="site-footer">
      <div className="container">
        <section className="loop" aria-labelledby="loop-title">
          <div>
            <h2 id="loop-title">{n.title}</h2>
            {n.body.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <NewsletterForm placeholder={n.placeholder} button={n.button} />
        </section>
        <nav className="foot-groups" aria-label="Footer">
          {footer.groups.map((group) =>
            group.href ? (
              <div key={group.title}>
                <h3>{group.title}</h3>
                <Link className="foot-big" href={group.href}>
                  {group.title}
                </Link>
              </div>
            ) : (
              <div key={group.title}>
                <h3>{group.title}</h3>
                <ul>
                  {group.links.map((link) => (
                    <li key={link.href + link.label}>
                      <Link href={link.href}>
                        {link.icon ? <Icon name={link.icon as IconName} /> : null}
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ),
          )}
        </nav>
        <div className="foot-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={site.logoLight.src}
            alt={site.logoLight.alt}
            width={216}
            height={180}
            loading="lazy"
          />
        </div>
        <div className="foot-bottom">
          <div className="socials">
            <SocialLinks site={site} />
          </div>
          <p>
            {footer.copyright} <span className="sep">|</span> {footer.designedBy.text}{' '}
            {footer.designedBy.href ? (
              <a href={footer.designedBy.href} target="_blank" rel="noopener noreferrer">
                {footer.designedBy.name}
              </a>
            ) : (
              <PendingLink note={footer.designedBy.pending ?? ''}>
                {footer.designedBy.name}
              </PendingLink>
            )}{' '}
            <span className="sep">|</span>{' '}
            <Link href={footer.photoCredits.href}>{footer.photoCredits.label}</Link>
          </p>
          <p>
            <a href={tel}>{contact.phone}</a>
            <span className="sep" aria-hidden="true">
              {' '}
              |{' '}
            </span>
            {contact.email ? (
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
            ) : (
              <span>{contact.emailNote}</span>
            )}
          </p>
        </div>
      </div>
    </footer>
  );
}
