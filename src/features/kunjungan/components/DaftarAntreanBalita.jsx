import { useState } from 'react';
import { Plus, RefreshCw, AlertCircle, Baby } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import useAuthStore from '@/store/authStore';
import { NikDisplay } from '@/components/ui/NikDisplay';

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import PilihSasaranDialog from './PilihSasaranDialog';
import PelayananBalitaDrawer from './PelayananBalitaDrawer';

const statusConfig = {
  'antri_meja_2': { label: 'Langkah 2', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  'antri_meja_3': { label: 'Langkah 3', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  'antri_meja_4': { label: 'Langkah 4', color: 'bg-red-100 text-red-800 border-red-200' },
  'antri_meja_5': { label: 'Langkah 5', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  'selesai': { label: 'Selesai', color: 'bg-green-100 text-green-800 border-green-200' }
};

const DaftarAntreanBalita = () => {
  const { user, activePosyanduId } = useAuthStore();
  const queryClient = useQueryClient();
  
  // Dialog Check-in (Meja 1)
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  // Drawer Pelayanan (Meja 2-5)
  const [selectedKunjungan, setSelectedKunjungan] = useState(null);

  const { data: antrean = [], isLoading, isFetching: isRefreshing, refetch } = useQuery({
    queryKey: ['antreanBalita', activePosyanduId],
    queryFn: async () => {
      const response = await api.get('/antrean/hari-ini', {
        params: activePosyanduId ? { posyandu_id: activePosyanduId } : {}
      });
      return response.data.data.balita || [];
    },
    refetchInterval: 30000, // Auto-refresh setiap 30 detik
  });

  const handleCardClick = (kunjungan) => {
    setSelectedKunjungan(kunjungan);
  };

  const handlePelayananSelesai = () => {
    setSelectedKunjungan(null);
    queryClient.invalidateQueries({ queryKey: ['antreanBalita', activePosyanduId] });
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col space-y-4">
        <div className="flex justify-between">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-32" />
        </div>
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50/50 rounded-xl border border-slate-200 overflow-hidden relative">
      {/* Header Sticky */}
      <div className="p-4 bg-white border-b flex flex-wrap justify-between items-center gap-3 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="px-3 py-1 bg-teal-100 text-teal-800">
            {antrean.length} Balita Hadir
          </Badge>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => refetch()}
            disabled={isRefreshing}
            className="h-8 w-8 text-slate-500"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        
        {user?.role === 'kader' && (
          <Button 
            onClick={() => setIsDialogOpen(true)}
            className="bg-teal-600 hover:bg-teal-700 shadow-sm text-sm h-9"
          >
            <Plus className="h-4 w-4 mr-1 md:mr-2" />
            <span className="hidden md:inline">Check-in Meja 1</span>
            <span className="md:hidden">Meja 1</span>
          </Button>
        )}
      </div>

      {/* Area Daftar Antrean */}
      <div className="flex-1 overflow-auto p-4 space-y-3">
        {antrean.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400">
            <AlertCircle className="h-12 w-12 mb-3 text-slate-300" />
            <p>Belum ada balita yang datang hari ini.</p>
          </div>
        ) : (
          antrean.map((item) => (
            <div 
              key={item.id} 
              onClick={() => handleCardClick(item)}
              className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 hover:border-teal-300 hover:shadow-md transition-all cursor-pointer flex justify-between items-center group relative overflow-hidden"
            >
              <div className="flex-1 min-w-0 pr-4">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-slate-800 text-base truncate group-hover:text-teal-700 transition-colors">
                    {item.balita?.nama_anak}
                  </h3>
                  {item.balita?.jenis_kelamin === 'L' ? (
                    <span className="text-xs font-bold text-blue-500">L</span>
                  ) : (
                    <span className="text-xs font-bold text-pink-500">P</span>
                  )}
                </div>
                <div className="text-xs text-slate-500 flex flex-col gap-0.5 mt-1">
                  <NikDisplay nik={item.balita?.nik} className="text-slate-500" />
                  <span>Ortu: <span className="font-medium text-slate-700">{item.balita?.nama_ortu || '-'}</span></span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                <Badge variant="outline" className={`${statusConfig[item.status_pelayanan]?.color || 'bg-slate-100'} px-2.5 py-1 text-xs whitespace-nowrap`}>
                  {statusConfig[item.status_pelayanan]?.label || item.status_pelayanan}
                </Badge>
                {item.status_pelayanan === 'selesai' && (
                  <span className="text-xs text-green-600 font-medium flex items-center">
                    <Baby className="h-3 w-3 mr-1" /> Tuntas
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Dialog & Drawer */}
      {isDialogOpen && (
        <PilihSasaranDialog
          isOpen={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          onSuccess={() => {
            setIsDialogOpen(false);
            queryClient.invalidateQueries({ queryKey: ['antreanBalita', activePosyanduId] });
          }}
          tipe="balita"
        />
      )} 
      {selectedKunjungan && (
        <PelayananBalitaDrawer
          isOpen={!!selectedKunjungan}
          onClose={() => setSelectedKunjungan(null)}
          kunjungan={selectedKunjungan}
          onSuccess={handlePelayananSelesai}
        />
      )}
    </div>
  );
};

export default DaftarAntreanBalita;
