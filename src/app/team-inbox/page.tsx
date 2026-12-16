import type { Metadata } from 'next';

import { TeamInbox } from './TeamInbox';

export const metadata: Metadata = {
  title: 'Team inbox',
  robots: { index: false, follow: false },
};

export default function TeamInboxPage() {
  return <TeamInbox />;
}
