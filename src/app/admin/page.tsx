import { redirect } from 'next/navigation';
import { isAuthenticated } from '@/lib/auth';
import { getCars } from '@/lib/cars-db';
import AdminDashboard from '@/components/AdminDashboard';
import Navbar from '@/components/Navbar';
import ParticleCanvas from '@/components/ParticleCanvas';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function AdminPage() {
  if (!(await isAuthenticated())) {
    redirect('/admin/login');
  }

  const cars = getCars();

  return (
    <>
      <ParticleCanvas />
      <Navbar />
      <div className="admin-shell">
        <AdminDashboard initialCars={cars} />
      </div>
    </>
  );
}
