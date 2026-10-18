import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Activity, CalendarDays } from 'lucide-react';
import api from '@/lib/axios';
import { formatDate, calculateAgeInMonths } from '@/lib/utils';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";



import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from '@/hooks/useAuth';
import { NikDisplay } from '@/components/ui/NikDisplay';
import PelayananBalitaDrawer from '@/features/kunjungan/components/PelayananBalitaDrawer';
import ResumeKunjunganBalitaDialog from './ResumeKunjunganBalitaDialog';
import KmsChart from './KmsChart';
import MpasiTab from './MpasiTab';
import PosyanduLainBadge from './PosyanduLainBadge';

const RiwayatBalitaDialog = ({ id, nama, isOpen, onClose }) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("histori");
  const [selectedKunjungan, setSelectedKunjungan] = useState(null);
  const queryClient = useQueryClient();

  // Hanya petugas pelayanan (sesuai route BE Meja 2-5) yang membuka drawer pelayanan; role lain,
  // termasuk petugas gizi, membuka Resume (baca saja). Dulu petugas gizi mendapat drawer yang
  // tampak bisa diisi lalu ditolak 403.
  const bisaMelayani = ['kader', 'bidan', 'nakes'].includes(user?.role);

  const { data, isLoading } = useQuery({
    queryKey: ['riwayat', 'balita', id],
    queryFn: async () => {
      const response = await api.get(`/sasaran/balita/${id}/riwayat`);
      return response.data.data;
    },
    enabled: isOpen && !!id, // Hanya jalan jika dialog terbuka dan id ada
  });

  const getStatusBadge = (status) => {
    if (status === 'selesai') return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none">Selesai</Badge>;
    if (status === 'mangkir') return <Badge className="bg-red-100 text-red-700 hover:bg-red-100 border-none">Tidak Hadir</Badge>;
    return <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100 border-none">Belum Selesai</Badge>;
  };

  // Bulan penuh dengan koreksi hari, sama dengan Resume, Meja 5, dan BE (diffInMonths).
  const hitungUsiaBulan = (tglLahir, tglKunjungan) => {
    if (!tglLahir || !tglKunjungan) return '-';
    return calculateAgeInMonths(tglLahir, tglKunjungan);
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()} disablePointerDismissal={false}>
        <DialogContent className="w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[85vh] flex flex-col p-0 overflow-hidden bg-slate-50 rounded-xl">
          <DialogHeader className="px-6 pt-4 pb-3 border-b border-slate-200 bg-white shrink-0 text-left">
            <div className="flex items-start justify-between relative pr-8">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-slate-500 mb-0.5">Riwayat KIA</span>
                <DialogTitle className="text-lg sm:text-xl font-semibold text-slate-800 leading-tight">
                  {nama}
                </DialogTitle>
                <DialogDescription className="text-sm font-medium text-slate-600 flex items-center gap-1 sm:gap-2 mt-1">
                  <NikDisplay nik={data?.nik} className="text-slate-500 text-xs sm:text-sm"/>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-6 pt-2">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center h-40 text-slate-500">
                <Loader2 className="w-8 h-8 animate-spin text-teal-500 mb-2" />
                <p>Memuat rekam medis...</p>
              </div>
            ) : data?.kunjungans?.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-slate-200 border-dashed">
                <Activity className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-lg font-medium text-slate-900">Belum Ada Riwayat</h3>
                <p className="text-slate-500 max-w-sm mx-auto mt-1 text-sm">
                  Balita ini belum memiliki catatan riwayat kunjungan ke posyandu.
                </p>
              </div>
            ) : (
              <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val)} className="w-full">
                <TabsList className="flex w-full h-auto min-h-[48px] gap-1 p-1 bg-slate-100/80 rounded-xl mb-4">
                  <TabsTrigger value="histori" className="flex-1 text-sm py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-teal-700 data-[state=active]:shadow-sm">Kunjungan</TabsTrigger>
                  <TabsTrigger value="kms" className="flex-1 text-sm py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-teal-700 data-[state=active]:shadow-sm">Grafik Pertumbuhan</TabsTrigger>
                  <TabsTrigger value="mpasi" className="flex-1 text-sm py-2 rounded-lg data-[state=active]:bg-white data-[state=active]:text-teal-700 data-[state=active]:shadow-sm">MPASI</TabsTrigger>
                </TabsList>

                <TabsContent value="histori" className="m-0 focus-visible:outline-none">
                  <div className="space-y-4">
                    {/* Timeline Layout */}
                    <div className="relative border-l-2 border-slate-200 ml-4 space-y-8 pb-4">
                      {[...(data?.kunjungans || [])]
                        .sort((a, b) => new Date(b.tgl_kunjungan) - new Date(a.tgl_kunjungan))
                        .map((kunjungan) => (
                          <div key={kunjungan.id} className="relative pl-6">
                            {/* Timeline Dot */}
                            <div className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full border-2 border-white ${kunjungan.status_pelayanan === 'selesai' ? 'bg-emerald-500' : 'bg-yellow-400'}`}></div>

                            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:border-teal-300 transition-colors cursor-pointer" onClick={() => setSelectedKunjungan({ ...kunjungan, balita: data })}>
                              <div className="flex flex-wrap items-center justify-between gap-3 mb-3 pb-3 border-b border-slate-100">
                                <div className="flex items-center gap-2 text-slate-700">
                                  <CalendarDays className="w-4 h-4 text-teal-600" />
                                  <span className="font-medium text-sm">{formatDate(kunjungan.tgl_kunjungan)}</span>
                                  <PosyanduLainBadge kunjungan={kunjungan} posyanduSaatIniId={data?.posyandu_id} />
                                </div>
                                <div className="flex items-center gap-3">
                                  {getStatusBadge(kunjungan.status_pelayanan)}
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-4 sm:gap-6">
                                <div className="space-y-1 min-w-[120px] flex-1">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-slate-700 w-full">
                                    <div className="grid grid-cols-[100px_10px_1fr] gap-x-2 gap-y-1 h-fit">
                                      <span className="text-slate-500">Usia</span>
                                      <span className="text-slate-500 text-center">:</span>
                                      <span><span className="font-medium text-slate-900">{hitungUsiaBulan(data?.tgl_lahir, kunjungan.tgl_kunjungan)}</span> bln</span>
                                      
                                      <span className="text-slate-500">Berat Badan</span>
                                      <span className="text-slate-500 text-center">:</span>
                                      <span><span className="font-medium text-slate-900">{kunjungan.berat || '-'}</span> kg</span>
                                      
                                      <span className="text-slate-500">Tinggi Badan</span>
                                      <span className="text-slate-500 text-center">:</span>
                                      <span><span className="font-medium text-slate-900">{kunjungan.tinggi || '-'}</span> cm</span>
                                    </div>
                                    <div className="grid grid-cols-[100px_10px_1fr] gap-x-2 gap-y-1 h-fit mt-1 sm:mt-0">
                                      <span className="text-slate-500">Cara Ukur TB</span>
                                      <span className="text-slate-500 text-center">:</span>
                                      <span className="capitalize font-medium text-slate-900">{kunjungan.cara_ukur || '-'}</span>

                                      <span className="text-slate-500">Lingkar Kepala</span>
                                      <span className="text-slate-500 text-center">:</span>
                                      <span><span className="font-medium text-slate-900">{kunjungan.lingkar_kepala || '-'}</span> cm</span>

                                      <span className="text-slate-500">Lingkar Lengan</span>
                                      <span className="text-slate-500 text-center">:</span>
                                      <span><span className="font-medium text-slate-900">{kunjungan.lila || '-'}</span> cm</span>
                                    </div>
                                  </div>
                                </div>


                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="kms">
                  <KmsChart data={data?.kunjungans} tglLahir={data?.tgl_lahir} beratLahir={data?.berat_lahir} panjangLahir={data?.panjang_lahir} />
                </TabsContent>
                <TabsContent value="mpasi">
                  <MpasiTab id={id} />
                </TabsContent>
              </Tabs>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {selectedKunjungan && (
        !bisaMelayani ? (
          <ResumeKunjunganBalitaDialog
            isOpen={!!selectedKunjungan}
            onClose={() => setSelectedKunjungan(null)}
            kunjungan={{
              ...selectedKunjungan,
              balita_id: data?.id
            }}
          />
        ) : (
          <PelayananBalitaDrawer
            isOpen={!!selectedKunjungan}
            onClose={() => setSelectedKunjungan(null)}
            kunjungan={{
              ...selectedKunjungan,
              balita_id: data?.id // Ensure ID is passed for header UI
            }}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['riwayat', 'balita', id] });
            }}
          />
        )
      )}
    </>
  );
};

export default RiwayatBalitaDialog;
