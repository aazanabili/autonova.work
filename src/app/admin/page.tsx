import { redirect } from 'next/navigation';
import { isAuthenticated } from '@/lib/auth';
import { getCars } from '@/lib/db';
import AdminDashboard from '@/components/AdminDashboard';
import Navbar from '@/components/Navbar';
import ParticleCanvas from '@/components/ParticleCanvas';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function AdminPage() {
  if (!(await isAuthenticated())) {
    redirect('/admin/login');
  }

  const cars = await getCars();

  return (
    <>
      <ParticleCanvas />
      <Navbar />
      <div style={{ paddingTop: '100px', minHeight: '100vh', paddingBottom: '50px' }}>
        <AdminDashboard initialCars={cars} />
      </div>
    </>
  );
}
