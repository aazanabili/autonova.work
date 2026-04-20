// Server Component — can export metadata safely
import type { Metadata } from 'next';
import DatenschutzContent from './DatenschutzContent';

export const metadata: Metadata = {
  title: 'Datenschutzerklärung | AutoNova Aurich',
  description: 'Datenschutzerklärung der AutoNova Fahrzeughandel & Fahrzeugservice gemäß DSGVO.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function DatenschutzPage() {
  return <DatenschutzContent />;
}
