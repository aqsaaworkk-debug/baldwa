import type { Metadata } from 'next';
import ClarksStage from '@/components/clarks/ClarksStage';
import '@/styles/clarks.css'; // only on this page (performance, 2026-12-03)

// Presentation film for the Clarks Udaipur Resort & Spa (client, 2026-12-02). Not linked from the site and not indexed.
export const metadata: Metadata = {
  title: 'Clarks Udaipur Resort & Spa | Pencil film',
  robots: { index: false, follow: false },
};

export default function ClarksPage() {
  return <ClarksStage />;
}
