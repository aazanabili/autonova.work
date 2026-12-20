// Server Component — can export metadata safely
import type { Metadata } from 'next';
import DatenschutzContent from './DatenschutzContent';

const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work').replace(/\/+$/, '');

export const metadata: Metadata = {
  title: 'Datenschutzerklärung | AutoNova Aurich',
  description: 'Datenschutzerklärung der AutoNova Fahrzeughandel & Fahrzeugservice gemäß DSGVO.',
  // Self canonical: the root layout's `alternates.canonical: "/"` would
  // otherwise point every legal page at the homepage.
  alternates: {
    canonical: `${baseUrl}/datenschutz/`,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function DatenschutzPage() {
  return <DatenschutzContent />;
}
