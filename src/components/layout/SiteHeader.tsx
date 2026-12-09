import Image from 'next/image';
import Link from 'next/link';

import { Button } from '@/components/ui/Button';
import type { Site } from '@/types/content';

import { DesktopNav } from './DesktopNav';
import { MainMenu } from './MainMenu';

/** Top bar: menu button below wide screens, inline navigation above them; logo centred; call to action right. */
export function SiteHeader({ site }: { site: Site }) {
  return (
    <header className="sticky top-0 z-40 border-b border-forest/10 bg-cream/95 text-forest backdrop-blur">
      <div className="mx-auto grid max-w-content grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3 sm:px-6 sm:py-2 lg:px-8">
        <div className="justify-self-start">
          <div className="lg:hidden">
            <MainMenu
              items={site.menu}
              labels={{
                open: site.header.menuLabel,
                close: site.header.closeMenuLabel,
                nav: site.ui.mainNavLabel,
              }}
            />
          </div>
          <div className="hidden lg:block">
            <DesktopNav items={site.menu} label={site.ui.mainNavLabel} />
          </div>
        </div>
        <Link href="/" className="block">
          <Image
            src={site.logo.src}
            alt={site.logo.alt}
            width={78}
            height={64}
            preload
            className="h-12 w-auto object-contain sm:h-21"
          />
        </Link>
        <div className="justify-self-end">
          <Button
            link={site.header.button}
            tone="cream"
            className="min-h-11 px-3 py-2 text-sm font-medium whitespace-nowrap uppercase sm:px-5"
          />
        </div>
      </div>
    </header>
  );
}
