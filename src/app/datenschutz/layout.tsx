import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Datenschutzerklärung | AutoNova - Ihre Kfz-Meisterwerkstatt in Aurich',
  description: 'Informationen zum Schutz Ihrer persönlichen Daten bei AutoNova Fahrzeughandel & Fahrzeugservice.',
};

export default function DatenschutzLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
