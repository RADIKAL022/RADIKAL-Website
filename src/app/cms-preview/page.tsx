import type { Metadata } from 'next';

import { LivePreview } from '@/components/preview/LivePreview';
import { getPage, getPageSlugs, getShop, getSite, getVoice } from '@/lib/content/loader';
import { getSiteUrl } from '@/lib/site-url';

/**
 * Live preview for the CMS editor (framed by /admin). Not linked anywhere, kept out of search
 * engines (noindex header + meta, robots.txt) and framable by this origin only (see headers.ts).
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
  searchParams: Promise<{ base?: string }>;
}) {
  const { base } = await searchParams;
  const basePage = base && getPageSlugs().includes(base) ? getPage(base) : undefined;
  return (
    <LivePreview
      site={getSite()}
      shop={getShop()}
      voice={getVoice()}
      basePage={basePage}
      origin={getSiteUrl()}
    />
  );
}
