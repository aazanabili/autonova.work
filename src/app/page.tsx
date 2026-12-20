import { Metadata } from 'next';
import PulseShell from '@/components/pulse/Shell';
import Workshop from '@/components/pulse/Workshop';

export const metadata: Metadata = {
  title: "AutoNova Aurich | Kfz-Reparatur Service, Reifenwechsel & Gebrauchtwagen",
  description: "AutoNova in Aurich: Ihr professioneller Kfz-Reparatur Service für Reifenwechsel, Wartung & hochwertige Gebrauchtwagen. Meisterqualität seit Jahren. Jetzt Termin vereinbaren!",
  openGraph: {
    title: "AutoNova Aurich | Kfz-Reparatur Service & Gebrauchtwagen",
    description: "Professioneller Kfz-Reparatur Service und geprüfte Gebrauchtwagen in Aurich. Ihr Partner für Qualität und Service.",
  }
};

export const revalidate = 900;



export default function Home() {
  return (
    <PulseShell><Workshop /></PulseShell>
  );
}
