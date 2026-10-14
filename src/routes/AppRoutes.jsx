import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import ProtectedRoute from '../components/layout/ProtectedRoute';
import { defaultPathForRole } from './defaultPath';
import { ROLE_HALAMAN } from './roles';
import MainLayout from '../components/layout/MainLayout';
import { useAuth } from '../hooks/useAuth';

// Lazy loaded components
const Login = React.lazy(() => import('../features/auth/Login'));
const Dashboard = React.lazy(() => import('../features/dashboard/Dashboard'));
const Profile = React.lazy(() => import('../features/auth/Profile'));
const SasaranLayout = React.lazy(() => import('../features/sasaran/SasaranLayout'));
const KunjunganLayout = React.lazy(() => import('../features/kunjungan/KunjunganLayout'));
const LaporanLayout = React.lazy(() => import('../features/laporan/LaporanLayout'));
const MpasiPage = React.lazy(() => import('../features/sasaran/MpasiPage'));
const UserManagement = React.lazy(() => import('../features/master-data/UserManagement'));
const PosyanduManagement = React.lazy(() => import('../features/master-data/PosyanduManagement'));
const JadwalManagement = React.lazy(() => import('../features/jadwal/JadwalManagement'));
const AuditLog = React.lazy(() => import('../features/sistem/AuditLog'));
const JadwalMpasiManagement = React.lazy(() => import('../features/jadwal/JadwalMpasiManagement'));
const PusatPersetujuan = React.lazy(() => import('../features/persetujuan/PusatPersetujuan'));
const KalenderOperasional = React.lazy(() => import('../features/kalender/KalenderOperasional'));
const DataNagari = React.lazy(() => import('../features/master-data/DataNagari'));

const LoadingScreen = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50">
    <div className="flex flex-col items-center gap-4 text-teal-600">
      <Loader2 className="h-10 w-10 animate-spin" />
      <p className="font-medium animate-pulse">Memuat komponen...</p>
    </div>
  </div>
);

const AppRoutes = () => {
  const { isAuthenticated, user } = useAuth();

  const getDefaultPath = () => {
    if (!isAuthenticated || !user) return '/login';
    return defaultPathForRole(user.role);
  };

  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/" element={<Navigate to={getDefaultPath()} replace />} />
        <Route 
          path="/login" 
          element={(isAuthenticated && user) ? <Navigate to={getDefaultPath()} replace /> : <Login />} 
        />

        {/* Rute Terlindungi dengan MainLayout */}
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            {/* Dashboard untuk Global Roles dan Bidan */}
            <Route element={<ProtectedRoute allowedRoles={ROLE_HALAMAN['/dashboard']} />}>
              <Route path="/dashboard" element={<Dashboard />} />
            </Route>
            
            <Route path="/profil" element={<Profile />} />
            
            <Route element={<ProtectedRoute allowedRoles={ROLE_HALAMAN['/kunjungan']} />}>
              <Route path="/kunjungan" element={<KunjunganLayout />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={ROLE_HALAMAN['/sasaran']} />}>
              <Route path="/sasaran" element={<SasaranLayout />} />
            </Route>
            {/* Monitoring MPASI Khusus Gizi */}
            <Route element={<ProtectedRoute allowedRoles={ROLE_HALAMAN['/mpasi']} />}>
              <Route path="/mpasi" element={<MpasiPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={ROLE_HALAMAN['/laporan']} />}>
              <Route path="/laporan" element={<LaporanLayout />} />
            </Route>
            <Route path="/kalender" element={<KalenderOperasional />} />
            
            {/* Jadwal Posyandu (Imunisasi) - Koord Imunisasi */}
            <Route element={<ProtectedRoute allowedRoles={ROLE_HALAMAN['/jadwal']} />}>
              <Route path="/jadwal" element={<JadwalManagement />} />
            </Route>

            {/* Jadwal MPASI - Koord Gizi */}
            <Route element={<ProtectedRoute allowedRoles={ROLE_HALAMAN['/jadwal-mpasi']} />}>
              <Route path="/jadwal-mpasi" element={<JadwalMpasiManagement />} />
            </Route>

            {/* Pusat Persetujuan - Khusus Kepala Puskesmas */}
            <Route element={<ProtectedRoute allowedRoles={ROLE_HALAMAN['/persetujuan']} />}>
              <Route path="/persetujuan" element={<PusatPersetujuan />} />
            </Route>
            
            {/* Route khusus Admin */}
            <Route element={<ProtectedRoute allowedRoles={ROLE_HALAMAN['/admin']} />}>
              <Route path="/admin/audit" element={<AuditLog />} />
              <Route path="/admin/users" element={<UserManagement />} />
              <Route path="/admin/posyandu" element={<PosyanduManagement />} />
              <Route path="/admin/nagari" element={<DataNagari />} />
            </Route>
          </Route>
        </Route>

        {/* Fallback Route */}
        <Route path="*" element={<Navigate to={getDefaultPath()} replace />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
