// Server Component — can export metadata safely
import type { Metadata } from 'next';
import ImpressumContent from './ImpressumContent';

const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work').replace(/\/+$/, '');

export const metadata: Metadata = {
  title: 'Impressum | AutoNova Aurich',
  description: 'Impressum und rechtliche Angaben der AutoNova Fahrzeughandel & Fahrzeugservice in Aurich.',
  // Self canonical: the root layout's `alternates.canonical: "/"` would
  // otherwise point every legal page at the homepage.
  alternates: {
    canonical: `${baseUrl}/impressum/`,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function ImpressumPage() {
  return <ImpressumContent />;
}
