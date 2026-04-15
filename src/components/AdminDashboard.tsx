'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Car } from '@/types';
import CarForm from './CarForm';
import PasswordChangeForm from './PasswordChangeForm';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faSignOutAlt, faShieldAlt } from '@fortawesome/free-solid-svg-icons';

export default function AdminDashboard({ initialCars }: { initialCars: Car[] }) {
  const [cars, setCars] = useState<Car[]>(initialCars);
  const [editingCar, setEditingCar] = useState<Car | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const router = useRouter();

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.refresh(); // This will trigger layout to redirect
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this car?')) return;
    
    try {
      const res = await fetch(`/api/admin/cars?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setCars(prev => prev.filter(c => c.id !== id));
      } else {
        alert('Failed to delete car');
      }
    } catch (err) {
      alert('An error occurred');
    }
  };

  const handleSave = (savedCar: Car) => {
    setCars(prev => {
      const index = prev.findIndex(c => c.id === savedCar.id);
      if (index >= 0) {
        const newCars = [...prev];
        newCars[index] = savedCar;
        return newCars;
      }
      return [...prev, savedCar];
    });
    setEditingCar(null);
    setIsAdding(false);
  };

  return (
    <div className="container" style={{ position: 'relative', zIndex: 10 }}>
      {/* Dashboard Header */}
      <div className="glass-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.5rem', marginBottom: '2rem' }}>
        <h1 style={{ fontFamily: 'var(--font-bebas)', fontSize: '2.5rem', margin: 0 }}>
          Admin <span className="text-gradient">Dashboard</span>
        </h1>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="btn btn-secondary" onClick={() => setIsChangingPassword(!isChangingPassword)}>
            <FontAwesomeIcon icon={faShieldAlt} /> Security
          </button>
          <button className="btn btn-primary" onClick={() => { setIsAdding(true); setIsChangingPassword(false); }}>
            <FontAwesomeIcon icon={faPlus} /> Add Car
          </button>
          <button className="btn btn-secondary" onClick={handleLogout} style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
            <FontAwesomeIcon icon={faSignOutAlt} /> Logout
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {isChangingPassword ? (
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <PasswordChangeForm onCancel={() => setIsChangingPassword(false)} />
        </div>
      ) : isAdding || editingCar ? (
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <button 
            onClick={() => { setIsAdding(false); setEditingCar(null); }}
            className="btn btn-secondary"
            style={{ 
              marginBottom: '2rem', 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.5rem',
              padding: '0.75rem 1.5rem',
              fontSize: '1rem'
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5"></path>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            Back to Dashboard
          </button>
          <CarForm 
            car={editingCar} 
            onSave={handleSave} 
            onCancel={() => { setIsAdding(false); setEditingCar(null); }} 
          />
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h2 style={{ marginBottom: '2rem' }}>Manage Your Fleet</h2>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
            {cars.map(car => {
              const title = typeof car.title === 'string' ? car.title : (car.title?.en || 'Unnamed Car');
              
              return (
                <div key={car.id} style={{ 
                  background: 'rgba(255, 255, 255, 0.05)', 
                  border: '1px solid rgba(255,255,255,0.1)', 
                  borderRadius: '12px', 
                  overflow: 'hidden' 
                }}>
                  <div style={{ height: '180px', background: '#1a1a1a', position: 'relative' }}>
                    <img 
                      src={car.images?.[0] || car.image || '/placeholder.jpg'} 
                      alt={title} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                  <div style={{ padding: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', fontWeight: 600 }}>{title}</h3>
                    <p style={{ color: 'rgba(255,255,255,0.6)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
                      {car.year} • {car.mileage} • {car.price}
                    </p>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button 
                        className="btn btn-secondary" 
                        style={{ flex: 1, padding: '0.5rem' }} 
                        onClick={() => setEditingCar(car)}
                      >
                        Edit
                      </button>
                      <button 
                        className="btn btn-secondary" 
                        style={{ flex: 1, padding: '0.5rem', borderColor: '#ff4d4d', color: '#ff4d4d' }}
                        onClick={() => handleDelete(car.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          
          {cars.length === 0 && (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'rgba(255,255,255,0.5)' }}>
              No cars found. Click "Add New Car" to get started.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
