import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import useAuthStore from '../../store/authStore';

const ProtectedRoute = ({ allowedRoles }) => {
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    // Jika terautentikasi tapi tidak ada data user (state korup), bersihkan state
    if (isAuthenticated && !user) {
      useAuthStore.getState().logout();
    }
  }, [isAuthenticated, user]);

  // Jika belum login atau state korup, tendang kembali ke halaman login
  if (!isAuthenticated || (isAuthenticated && !user)) {
    return <Navigate to="/login" replace />;
  }

  // Jika rute membutuhkan role spesifik, verifikasi apakah role user valid
  if (allowedRoles && allowedRoles.length > 0) {
    if (!allowedRoles.includes(user.role)) {
      // Jika role tidak sesuai, tendang ke halaman default berdasarkan role
      const defaultPath = (user.role === 'kader' || user.role === 'nakes') ? '/kunjungan' : '/dashboard';
      return <Navigate to={defaultPath} replace />;
    }
  }

  // Jika lolos semua pemeriksaan, render anak komponen (Outlet)
  return <Outlet />;
};

export default ProtectedRoute;
