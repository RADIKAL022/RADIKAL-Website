import type { Site } from '@/types/content';

import { Icon } from './Icon';
import { PendingLink } from './PendingLink';

/** Round social media icons. Accounts without an address show a short notice when clicked. */
export function SocialLinks({ site, className = 'social' }: { site: Site; className?: string }) {
  return (
    <>
      {site.social.map((link) => {
        const inner = (
          <>
            <Icon name={link.platform} />
            <span className="sr-only">{link.label}</span>
          </>
        );
        return link.href ? (
          <a
            key={link.platform}
            className={className}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {inner}
          </a>
        ) : (
          <PendingLink
            key={link.platform}
            className={className}
            note={`${link.label} ${site.socialPending}`}
          >
            {inner}
          </PendingLink>
        );
      })}
    </>
  );
}
