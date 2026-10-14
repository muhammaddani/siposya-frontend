import { useQuery } from '@tanstack/react-query';
import { Baby, PersonStanding, Map } from 'lucide-react';
import api from '@/lib/axios';

import { Skeleton } from "@/components/ui/skeleton";

const PopulasiSection = () => {
  const { data: responseData, isLoading } = useQuery({
    queryKey: ['dashboard', 'statistik-sasaran'],
    queryFn: async () => {
      const response = await api.get('/dashboard/statistik-sasaran');
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
  });

  const nagaris = responseData?.data || [];
  const dataType = responseData?.type || 'nagari';

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4">
          <Skeleton className="h-6 w-3/4 mb-2" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="p-4 space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    );
  }

  // Hitung Total Seluruh Nagari
  const totalBalita = nagaris.reduce((acc, curr) => acc + (curr.balitas_count || 0), 0);
  const totalBumil = nagaris.reduce((acc, curr) => acc + (curr.ibu_hamils_count || 0), 0);
  const totalNifas = nagaris.reduce((acc, curr) => acc + (curr.ibu_nifas_count || 0), 0);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 border-t-4 border-t-slate-800 flex flex-col h-full max-h-[500px] lg:max-h-none overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-col gap-1.5">
        <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
          <Map className="h-5 w-5 text-slate-500" />
          Total Sasaran Aktif
        </h3>
      </div>
      
      <div className="flex-1 flex flex-col min-h-0">
        <div className="bg-slate-50 p-4 border-b border-slate-100 flex justify-between items-center">
          <div>
            <p className="text-xs text-slate-500 font-medium">TOTAL SASARAN</p>
            {/* Jumlah sasaran per program, bukan jumlah orang: ibu yang bersalin bulan ini
                tercatat sebagai sasaran bumil sekaligus nifas. */}
            <p className="text-2xl font-black text-slate-800">{totalBalita + totalBumil + totalNifas} <span className="text-sm font-normal text-slate-500">Sasaran</span></p>
            <p className="text-[11px] text-slate-400">Satu ibu bisa terhitung sebagai bumil & nifas di bulan yang sama.</p>
          </div>
          <div className="flex gap-3 text-right">
            <div>
              <p className="text-xs font-bold text-teal-600 uppercase">Balita</p>
              <p className="font-bold">{totalBalita}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-pink-600 uppercase">Bumil</p>
              <p className="font-bold">{totalBumil}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-purple-600 uppercase">Nifas</p>
              <p className="font-bold">{totalNifas}</p>
            </div>
          </div>
        </div>

        <div className="p-2 flex-1 overflow-y-auto custom-scrollbar">
          {nagaris.length === 0 ? (
            <div className="p-4 text-center text-sm text-slate-500">Belum ada data wilayah.</div>
          ) : (
            nagaris.map((item) => (
              <div key={item.id} className="p-2 md:p-3 mb-1 md:mb-2 rounded-lg hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                <p className="font-semibold text-sm text-slate-800 mb-1 md:mb-2 truncate" title={dataType === 'nagari' ? item.nama_nagari : item.nama_posyandu}>
                  {dataType === 'nagari' ? item.nama_nagari : item.nama_posyandu}
                </p>
                <div className="flex justify-between items-center text-xs gap-1">
                  <div className="flex-1 flex items-center justify-center gap-1 bg-teal-50 text-teal-700 px-1.5 py-1 rounded-md">
                    <Baby className="h-3 w-3" />
                    <span className="font-medium truncate">{item.balitas_count} Balita</span>
                  </div>
                  <div className="flex-1 flex items-center justify-center gap-1 bg-pink-50 text-pink-700 px-1.5 py-1 rounded-md">
                    <PersonStanding className="h-3 w-3" />
                    <span className="font-medium truncate">{item.ibu_hamils_count} Bumil</span>
                  </div>
                  <div className="flex-1 flex items-center justify-center gap-1 bg-purple-50 text-purple-700 px-1.5 py-1 rounded-md">
                    <PersonStanding className="h-3 w-3" />
                    <span className="font-medium truncate">{item.ibu_nifas_count || 0} Nifas</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default PopulasiSection;
