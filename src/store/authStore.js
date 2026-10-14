import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { catatAktivitas } from '../lib/aktivitas';

const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      activePosyanduId: null, // Posyandu yang sedang aktif/dipilih (untuk Bidan/Nakes)

      // Fungsi untuk menyimpan data saat berhasil login
      login: (userData, tokenStr) => {
        // Mulai hitungan idle dari login ini, bukan dari sesi lama di perangkat yang sama.
        catatAktivitas();
        set({
          user: userData,
          token: tokenStr,
          isAuthenticated: true,
          activePosyanduId: null,
        });
      },

      // Fungsi untuk menghapus sesi (logout)
      logout: () => set({
        user: null,
        token: null,
        isAuthenticated: false,
        activePosyanduId: null,
      }),

      // Fungsi untuk mengubah posyandu yang sedang aktif
      setActivePosyandu: (id) => set({ activePosyanduId: id }),

      // Fungsi untuk update data user (misal: setelah edit profil)
      updateUser: (userData) => set((state) => ({
        user: { ...state.user, ...userData }
      })),
    }),
    {
      name: 'posyandu-auth-storage', // Nama key di localStorage
      storage: createJSONStorage(() => localStorage),
    }
  )
);

// Sinkron antar tab: logout/login di satu tab memperbarui tab lain. Tanpa ini, tab lain tetap
// merasa login dengan token yang sudah dihapus server, lalu baru keluar saat kena 401.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'posyandu-auth-storage') {
      useAuthStore.persist.rehydrate();
    }
  });
}

export default useAuthStore;
