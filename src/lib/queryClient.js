import { QueryClient } from '@tanstack/react-query';
import useAuthStore from '../store/authStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 menit
    },
  },
});

// Query key tidak memuat identitas user, jadi cache harus dibuang setiap kali sesi berganti.
// Satu titik ini menangani semua jalur: login, logout manual, 401 (axios), idle timeout,
// dan logout semua perangkat. Tanpa ini, di perangkat bersama user berikutnya bisa melihat
// data sasaran/antrean user sebelumnya dari cache.
useAuthStore.subscribe((state, prev) => {
  if (state.token !== prev.token) {
    queryClient.clear();
  }
});

export default queryClient;
