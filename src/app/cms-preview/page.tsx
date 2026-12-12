import type { Metadata } from 'next';

import { LivePreview } from '@/components/preview/LivePreview';
import { getPage, getShop, getSite, getVoice } from '@/lib/content/runtime-loader';
import { getSiteUrl } from '@/lib/site-url';

/**
 * Live preview for the CMS editor (framed by /admin). Not linked anywhere, kept out of search
 * engines (noindex header + meta, robots.txt) and framable by this origin only (see headers.ts).
 *
 * `?views=page,products&start=products` lists what the editor can switch between (page, products,
 * articles, cookie, notfound, info) and which one shows first.
 *
 * `?base=shop` names the page to show when the editor is changing shared data (prices, menu,
 * footer, articles...) instead of a page: the draft data is poured into that real page.
 */
export const metadata: Metadata = {
  title: 'Live preview',
  robots: { index: false, follow: false },
};

export default async function CmsPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ base?: string; views?: string; start?: string }>;
}) {
  const { base, views, start } = await searchParams;
  const [basePage, site, shop, voice] = await Promise.all([
    base ? getPage(base) : null,
    getSite(),
    getShop(),
    getVoice(),
  ]);
  return (
    <LivePreview
      site={site}
      shop={shop}
      voice={voice}
      basePage={basePage ?? undefined}
      views={views ? views.split(',') : undefined}
      start={start}
      origin={getSiteUrl()}
    />
  );
}
