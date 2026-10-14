import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/axios';
import useAuthStore from '../store/authStore';

// Helper untuk komparasi object secara mendalam, lebih aman dari JSON.stringify
// karena tidak terpengaruh oleh urutan key pada JSON
const deepEqual = (obj1, obj2) => {
  if (obj1 === obj2) return true;
  if (typeof obj1 !== 'object' || obj1 === null || typeof obj2 !== 'object' || obj2 === null) {
    return false;
  }
  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);
  if (keys1.length !== keys2.length) return false;
  for (const key of keys1) {
    if (!keys2.includes(key) || !deepEqual(obj1[key], obj2[key])) return false;
  }
  return true;
};

export const useAuth = () => {
  const { user, isAuthenticated, login, logout, updateUser } = useAuthStore();
  const queryClient = useQueryClient();

  // Validasi sesi ke backend (menggantikan validateSession di store)
  const validateSessionQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const { data } = await api.get('/auth/me');
      return data.data;
    },
    enabled: isAuthenticated, // Hanya fetch jika dianggap login
    staleTime: 5 * 60 * 1000, // 5 menit cache
    retry: false, // Jangan retry jika 401
  });

  // Sinkronkan data profil terbaru dengan Zustand (pengganti onSuccess yang deprecated)
  useEffect(() => {
    if (validateSessionQuery.data) {
      const currentUser = useAuthStore.getState().user;
      if (!deepEqual(currentUser, validateSessionQuery.data)) {
        updateUser(validateSessionQuery.data);
      }
      
      // Keamanan UX: Reset activePosyanduId jika Admin tiba-tiba mencabut akses user dari Posyandu tersebut saat user sedang aktif
      const activePosyanduId = useAuthStore.getState().activePosyanduId;
      if (activePosyanduId && validateSessionQuery.data.posyandus) {
        const stillHasAccess = validateSessionQuery.data.posyandus.some(p => p.id === activePosyanduId);
        if (!stillHasAccess) {
          useAuthStore.getState().setActivePosyandu(null);
        }
      }
    }
  }, [validateSessionQuery.data, updateUser]);

  // Mutasi untuk Login
  const loginMutation = useMutation({
    mutationFn: async (credentials) => {
      // BE memakai token Bearer (bukan cookie SPA Sanctum), jadi tidak perlu /sanctum/csrf-cookie.
      // Panggilan itu dulu memakai VITE_API_URL.replace(...) tanpa pengaman: bila variabel tidak
      // ter-set saat build, login gagal total walau axios punya fallback.
      const { data } = await api.post('/auth/login', credentials);
      return data.data;
    },
    onSuccess: (data) => {
      // Simpan ke Zustand (localStorage)
      login(data.user, data.access_token);
      queryClient.setQueryData(['auth', 'me'], data.user);
    },
  });

  // Mutasi untuk Logout. Sesi lokal SELALU diakhiri, walau request ke server gagal
  // (jaringan putus/timeout), agar user tidak tertinggal login di perangkat bersama.
  // Cache React Query dibersihkan otomatis saat token berubah (lib/queryClient.js).
  const logoutMutation = useMutation({
    mutationFn: async () => {
      try {
        await api.post('/auth/logout');
        return { serverOk: true };
      } catch {
        return { serverOk: false };
      }
    },
    onSettled: () => {
      logout();
    },
  });

  return {
    user,
    isAuthenticated,
    isValidating: validateSessionQuery.isLoading,
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    logout: logoutMutation.mutateAsync,
    isLoggingOut: logoutMutation.isPending,
  };
};
