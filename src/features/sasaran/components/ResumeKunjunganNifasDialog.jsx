
import { useQuery } from '@tanstack/react-query';
import { Loader2, CalendarDays, HeartPulse, Activity, FileText } from 'lucide-react';
import api from '@/lib/axios';
import { formatDate, calculateNifasAgeDays } from '@/lib/utils';
import { NikDisplay } from '@/components/ui/NikDisplay';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

const ResumeKunjunganNifasDialog = ({ isOpen, onClose, kunjungan }) => {
  const { data: detailKunjungan, isLoading, isError } = useQuery({
    queryKey: ['kunjungan', 'nifas', kunjungan?.id],
    queryFn: async () => {
      const response = await api.get(`/kunjungan/nifas/${kunjungan.id}`);
      return response.data.data;
    },
    enabled: isOpen && !!kunjungan?.id,
  });

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()} disablePointerDismissal={false}>
      <DialogContent showCloseButton={false} className="w-[95vw] sm:max-w-md md:max-w-2xl lg:max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white/95 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-2xl">
        <DialogHeader className="shrink-0 bg-white/80 backdrop-blur-md border-b border-slate-100 px-4 sm:px-6 pt-4 pb-3 shadow-sm text-left relative">
          <div className="flex flex-col">
            <span className="text-sm font-medium text-slate-500 mb-0.5 whitespace-nowrap pr-10">Resume Kunjungan Nifas</span>
            <DialogTitle className="text-lg sm:text-xl font-semibold text-slate-800 leading-tight pr-10">
              {kunjungan?.ibu_hamil?.nama_ibu}
            </DialogTitle>
            <DialogDescription className="text-sm font-medium text-slate-600 flex flex-wrap items-center justify-between gap-2 mt-1.5 w-full">
              <NikDisplay nik={kunjungan?.ibu_hamil?.nik} className="text-slate-500 text-xs sm:text-sm" />
              {detailKunjungan && (
                <Badge variant="outline" className={`h-5 px-1.5 text-[10px] sm:text-xs shrink-0 ${detailKunjungan.status_pelayanan === 'selesai' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-yellow-50 text-yellow-700 border-yellow-200'}`}>
                  {detailKunjungan.status_pelayanan.replace(/_/g, ' ').toUpperCase()}
                </Badge>
              )}
            </DialogDescription>
          </div>

          <button onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-full hover:bg-slate-100 text-slate-500 transition-colors">
            <span className="sr-only">Tutup</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
          </button>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pt-2 sm:pt-3 space-y-4 sm:space-y-6 bg-slate-50/30">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-48 text-slate-500">
              <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-4 drop-shadow-sm" />
              <p className="font-medium animate-pulse">Memuat rekam medis kunjungan...</p>
            </div>
          ) : isError || !detailKunjungan ? (
            <div className="flex flex-col items-center justify-center py-12 text-red-500">
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-3">
                <FileText className="w-8 h-8 text-red-500" />
              </div>
              <p className="font-medium text-lg">Gagal memuat detail kunjungan.</p>
            </div>
          ) : (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Info Umum */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 p-5">
                <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2.5">
                  <span className="p-1.5 bg-purple-50 rounded-lg"><CalendarDays className="w-4 h-4 text-purple-600" /></span>
                  Informasi Kunjungan
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-slate-500 text-xs">Tanggal</p>
                    <p className="font-medium text-slate-800">{formatDate(detailKunjungan.tanggal_kunjungan)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Jenis</p>
                    <p className="font-medium text-slate-800 capitalize">{detailKunjungan.jenis_kunjungan?.replace('_', ' ') || '-'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Usia Nifas</p>
                    <p className="font-medium text-slate-800">
                      {detailKunjungan?.kehamilan?.tanggal_selesai
                        ? `${calculateNifasAgeDays(detailKunjungan.kehamilan.tanggal_selesai, detailKunjungan.tanggal_kunjungan)} Hari`
                        : (kunjungan?.ibu_hamil?.kehamilan_aktif?.tanggal_selesai ? `${calculateNifasAgeDays(kunjungan.ibu_hamil.kehamilan_aktif.tanggal_selesai, detailKunjungan.tanggal_kunjungan)} Hari` : '-')}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Tempat</p>
                    <p className="font-medium text-slate-800">{detailKunjungan.jadwal_posyandu?.posyandu?.nama_posyandu || 'Posyandu'}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Pemeriksaan Fisik (Meja 3 & 4) */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 p-5 flex flex-col">
                  <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2.5">
                    <span className="p-1.5 bg-purple-50 rounded-lg"><HeartPulse className="w-4 h-4 text-purple-600" /></span>
                    Pemeriksaan Fisik & Klinis
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">Berat Badan (kg)</span>
                      <span className="font-medium">{detailKunjungan.berat_badan ? `${detailKunjungan.berat_badan} kg` : '-'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">LiLA (cm)</span>
                      <span className="font-medium">{detailKunjungan.lila ? `${detailKunjungan.lila} cm` : '-'}</span>
                    </div>
                    <div className="flex justify-between pb-2">
                      <span className="text-slate-600">Tekanan Darah (mmHg)</span>
                      <span className="font-medium">{detailKunjungan.tekanan_darah ? `${detailKunjungan.tekanan_darah} mmHg` : '-'}</span>
                    </div>
                  </div>
                </div>
                {/* Pelayanan & Tindakan (Meja 5) */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 p-5 flex flex-col">
                  <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2.5">
                    <span className="p-1.5 bg-purple-50 rounded-lg"><Activity className="w-4 h-4 text-purple-600" /></span>
                    Pelayanan & Tindakan Nakes
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">Menyusui</span>
                      <span className="font-medium text-slate-800">{detailKunjungan.menyusui ? 'Ya' : 'Tidak'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">Pemberian Vitamin A</span>
                      <span className="font-medium text-slate-800">{detailKunjungan.pemberian_vit_a ? 'Ya' : 'Tidak'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">KB Pasca Persalinan</span>
                      <span className="font-medium text-slate-800">{detailKunjungan.kb_pasca_persalinan || 'Belum'}</span>
                    </div>
                    <div className="flex flex-col gap-1 pt-1">
                      <span className="text-slate-600">Materi Edukasi yang Diberikan</span>
                      <p className="text-slate-800 font-medium bg-slate-50 p-2.5 rounded-lg border border-slate-100 min-h-[40px] leading-relaxed">{detailKunjungan.edukasi || 'Tidak ada catatan edukasi'}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ResumeKunjunganNifasDialog;
