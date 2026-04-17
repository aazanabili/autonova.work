import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Datenschutzerklärung | AutoNova - Ihr Kfz-Meister Reparatur Service in Aurich',
  description: 'Informationen zum Schutz Ihrer persönlichen Daten bei AutoNova Fahrzeughandel & Fahrzeugservice.',
};

export default function DatenschutzLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
