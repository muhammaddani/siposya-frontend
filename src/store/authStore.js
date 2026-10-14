import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      activePosyanduId: null, // Posyandu yang sedang aktif/dipilih (untuk Bidan/Nakes)

      // Fungsi untuk menyimpan data saat berhasil login
      login: (userData, tokenStr) => {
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

export default useAuthStore;
