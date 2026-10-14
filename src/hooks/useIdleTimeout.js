import { useEffect, useRef } from 'react';
import useAuthStore from '../store/authStore';
import { toast } from 'sonner';
import api from '../lib/axios';

export const useIdleTimeout = (timeoutMinutes = 60) => {
  const { isAuthenticated, logout } = useAuthStore();
  const timeoutRef = useRef(null);


  useEffect(() => {
    if (!isAuthenticated) return;

    const handleIdle = async () => {
      if (isAuthenticated) {
        toast.error('Sesi telah berakhir karena tidak ada aktivitas.');
        
        try {
          // BUNUH TOKEN HANTU DI BACKEND dengan penanda idle timeout
          await api.post('/auth/logout', { reason: 'idle_timeout' });
        } catch (error) {
          console.error("Gagal mematikan sesi di server (mungkin sudah kedaluwarsa)", error);
        }

        logout();
        window.dispatchEvent(new Event('auth:unauthorized'));
      }
    };

    const resetTimer = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (isAuthenticated) {
        timeoutRef.current = setTimeout(handleIdle, timeoutMinutes * 60 * 1000);
      }
    };

    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart'];
    
    events.forEach(event => {
      window.addEventListener(event, resetTimer, false);
    });

    resetTimer();

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      events.forEach(event => {
        window.removeEventListener(event, resetTimer, false);
      });
    };
  }, [isAuthenticated, timeoutMinutes, logout]);
};
