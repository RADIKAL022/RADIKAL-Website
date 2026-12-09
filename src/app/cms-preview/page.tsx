import type { Metadata } from 'next';

import { LivePreview } from '@/components/preview/LivePreview';
import { getShop, getSite, getVoice } from '@/lib/content/loader';
import { getSiteUrl } from '@/lib/site-url';

/**
 * Live preview for the CMS editor (framed by /admin). Not linked anywhere, kept out of search
 * engines (noindex header + meta, robots.txt) and framable by this origin only (see headers.ts).
 */
export const metadata: Metadata = {
  title: 'Live preview',
  robots: { index: false, follow: false },
};

export default function CmsPreviewPage() {
  return <LivePreview site={getSite()} shop={getShop()} voice={getVoice()} origin={getSiteUrl()} />;
}
