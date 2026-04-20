// Server Component — can export metadata safely
import type { Metadata } from 'next';
import ImpressumContent from './ImpressumContent';

export const metadata: Metadata = {
  title: 'Impressum | AutoNova Aurich',
  description: 'Impressum und rechtliche Angaben der AutoNova Fahrzeughandel & Fahrzeugservice in Aurich.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ImpressumPage() {
  return <ImpressumContent />;
}
