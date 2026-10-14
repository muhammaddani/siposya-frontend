import { useEffect } from 'react';
import useAuthStore from '../store/authStore';
import { toast } from 'sonner';
import api from '../lib/axios';
import { bacaAktivitasTerakhir, catatAktivitas } from '../lib/aktivitas';

const INTERVAL_CEK_MS = 30 * 1000;
// Batasi tulis ke localStorage (mousemove sangat sering); presisi 15 detik sudah cukup.
const JEDA_CATAT_MS = 15 * 1000;

export const useIdleTimeout = (timeoutMinutes = 60) => {
  const { isAuthenticated, logout } = useAuthStore();

  useEffect(() => {
    if (!isAuthenticated) return;

    const batasMs = timeoutMinutes * 60 * 1000;
    let terakhirDicatat = 0;
    let sedangLogout = false;

    const handleIdle = async () => {
      if (sedangLogout || !useAuthStore.getState().isAuthenticated) return;
      sedangLogout = true;
      toast.error('Sesi telah berakhir karena tidak ada aktivitas.');

      try {
        // BUNUH TOKEN HANTU DI BACKEND dengan penanda idle timeout
        await api.post('/auth/logout', { reason: 'idle_timeout' });
      } catch (error) {
        // Tab lain mungkin sudah logout lebih dulu (token sudah dihapus): 401 wajar.
        console.error("Gagal mematikan sesi di server (mungkin sudah kedaluwarsa)", error);
      }

      // Tab lain ikut keluar lewat event storage (lihat authStore).
      logout();
      window.dispatchEvent(new Event('auth:unauthorized'));
    };

    const onAktivitas = () => {
      const sekarang = Date.now();
      if (sekarang - terakhirDicatat >= JEDA_CATAT_MS) {
        terakhirDicatat = sekarang;
        catatAktivitas(sekarang);
      }
    };

    const cekIdle = () => {
      const terakhir = bacaAktivitasTerakhir();
      if (terakhir && Date.now() - terakhir >= batasMs) handleIdle();
    };

    if (!bacaAktivitasTerakhir()) catatAktivitas();
    // Cek segera: browser yang dibuka lagi setelah lama ditinggal langsung diakhiri sesinya.
    cekIdle();
    const interval = setInterval(cekIdle, INTERVAL_CEK_MS);

    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart'];
    events.forEach(event => window.addEventListener(event, onAktivitas, false));

    return () => {
      clearInterval(interval);
      events.forEach(event => window.removeEventListener(event, onAktivitas, false));
    };
  }, [isAuthenticated, timeoutMinutes, logout]);
};
