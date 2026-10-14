import { useQuery } from '@tanstack/react-query';
import api from '../lib/axios';

// Hook untuk fetch Posyandu
export const usePosyandu = () => {
  return useQuery({
    queryKey: ['master', 'posyandu'],
    queryFn: async () => {
      const response = await api.get('/master/posyandu');
      return response.data?.data?.data || response.data?.data || [];
    },
    staleTime: 60 * 60 * 1000, // Cache selama 1 jam karena jarang berubah
  });
};

// Hook untuk fetch Nagari
export const useNagari = () => {
  return useQuery({
    queryKey: ['master', 'nagari'],
    queryFn: async () => {
      const response = await api.get('/master/nagari');
      return response.data?.data?.data || response.data?.data || [];
    },
    staleTime: 60 * 60 * 1000, // Cache selama 1 jam
  });
};

