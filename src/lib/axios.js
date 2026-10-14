import axios from 'axios';
import useAuthStore from '../store/authStore';
import { toast } from 'sonner';

if (!import.meta.env.VITE_API_URL) {
  console.warn('⚠️ Peringatan: VITE_API_URL tidak ditemukan di environment variables. Aplikasi mungkin tidak terhubung ke backend yang benar.');
}

// Buat instance axios dengan konfigurasi dasar
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'x-tunnel-skip-anti-phishing-page': 'true', // Header wajib untuk Microsoft DevTunnels
    'ngrok-skip-browser-warning': 'true', // Header wajib untuk Ngrok
  },
  // Izinkan pengiriman cookie/kredensial ke Laravel Sanctum
  withCredentials: true,
  // Terapkan Timeout 15 Detik agar UI tidak nge-hang jika server mati/jaringan lambat
  timeout: 15000,
});

// Request Interceptor: Otomatis menyuntikkan Token Bearer jika ada
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Menangani Token Kedaluwarsa secara global
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Tangani Timeout
    if (error.code === 'ECONNABORTED') {
      error.response = { data: { message: 'Koneksi terputus. Server memakan waktu terlalu lama untuk merespons.' } };
    }
    
    // Jika backend membalas 401 Unauthorized, otomatis logout user
    if (error.response && error.response.status === 401) {
      // Guard: Jangan redirect jika sudah di halaman login (mencegah loop)
      const isOnLoginPage = window.location.pathname === '/login';
      if (!isOnLoginPage) {
        useAuthStore.getState().logout();
        window.dispatchEvent(new Event('auth:unauthorized'));
      }
    }
    
    // Penanganan Global Server Error (500+)
    if (error.response && error.response.status >= 500) {
      toast.error('Terjadi kesalahan pada server. Tim kami telah diberitahu mengenai masalah ini.');
    }
    
    return Promise.reject(error);
  }
);

export default api;
