import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Impressum | AutoNova - Ihr Kfz-Meister Reparatur Service in Aurich',
  description: 'Rechtliche Informationen und Kontaktangaben der AutoNova Fahrzeughandel & Fahrzeugservice in Aurich.',
};

export default function ImpressumLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
