import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, CalendarDays, Scaling, ShieldCheck, Bone, Info, Utensils, CheckCircle2 } from 'lucide-react';
import api from '@/lib/axios';
import { formatDate, calculateAgeInMonths } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { NikDisplay } from '@/components/ui/NikDisplay';

const mpasiItems = [
  { id: 'asi', label: 'ASI (Air Susu Ibu)' },
  { id: 'mpasi_sereal', label: 'Biji-bijian, Akar, Umbi' },
  { id: 'mpasi_kacang', label: 'Kacang-kacangan' },
  { id: 'mpasi_susu', label: 'Susu / Produk Olahan' },
  { id: 'mpasi_daging_unggas', label: 'Daging, Ikan, Unggas' },
  { id: 'mpasi_telur', label: 'Telur' },
  { id: 'mpasi_buah_sayur_vita', label: 'Buah / Sayur Kaya Vit A' },
  { id: 'mpasi_buah_sayur_lain', label: 'Buah / Sayur Lainnya' },
];

const ResumeKunjunganBalitaDialog = ({ isOpen, onClose, kunjungan }) => {
  const { data: detailKunjungan, isLoading, isError } = useQuery({
    queryKey: ['kunjungan', 'balita', kunjungan?.id],
    queryFn: async () => {
      const response = await api.get(`/kunjungan/balita/${kunjungan.id}`);
      return response.data.data;
    },
    enabled: isOpen && !!kunjungan?.id,
  });

  const balitaId = detailKunjungan?.balita?.id || kunjungan?.balita?.id || kunjungan?.balita_id;

  const { data: mpasiHistory } = useQuery({
    queryKey: ['histori-mpasi', balitaId],
    queryFn: async () => {
      const res = await api.get(`/monitoring-mpasi/balita/${balitaId}`);
      return res.data?.data || res.data || [];
    },
    enabled: isOpen && !!balitaId,
  });

  const evaluasiMpasi = useMemo(() => {
    const tgl = detailKunjungan?.tgl_kunjungan || kunjungan?.tgl_kunjungan;
    if (!mpasiHistory || !tgl) return null;
    const historyArray = Array.isArray(mpasiHistory) ? mpasiHistory : [];

    // Fungsi untuk mendapatkan YYYY-MM-DD sesuai zona waktu lokal pengguna
    // Mencegah bug timezone (misal: "2026-10-02T17:00:00.000000Z" terpotong jadi "2026-10-02" padahal lokal "2026-10-03")
    const getLocalYYYYMMDD = (dateStr) => {
      if (!dateStr) return null;
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return String(dateStr).substring(0, 10);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const targetDate = getLocalYYYYMMDD(tgl);
    const balita = detailKunjungan?.balita || kunjungan?.balita;
    const targetUsiaBulan = kunjungan?.usia_bulan ?? (balita?.tgl_lahir ? calculateAgeInMonths(balita.tgl_lahir, tgl) : null);

    return historyArray.find(item => {
      // 1. Prioritaskan kecocokan tanggal yang akurat (Timezone-safe)
      if (item.tanggal_monitoring && getLocalYYYYMMDD(item.tanggal_monitoring) === targetDate) {
        return true;
      }
      // 2. Fallback: Jika tanggal beda tipis, cocokkan berdasarkan umur (bulan)
      if (item.umur_bulan != null && targetUsiaBulan != null && item.umur_bulan === targetUsiaBulan) {
        return true;
      }
      return false;
    }) || null;
  }, [mpasiHistory, detailKunjungan, kunjungan]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()} disablePointerDismissal={false}>
      <DialogContent showCloseButton={false} className="w-[95vw] sm:max-w-md md:max-w-2xl lg:max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white/95 backdrop-blur-xl border border-slate-200/60 rounded-2xl shadow-2xl">
        <DialogHeader className="shrink-0 bg-white/80 backdrop-blur-md border-b border-slate-100 px-4 sm:px-6 pt-4 pb-3 shadow-sm text-left relative">
          <div className="flex flex-col">
            <span className="text-sm font-medium text-slate-500 mb-0.5 whitespace-nowrap pr-10">Resume Kunjungan Balita</span>
            <DialogTitle className="text-lg sm:text-xl font-semibold text-slate-800 leading-tight pr-10">
              {kunjungan?.balita?.nama_anak}
            </DialogTitle>
            <DialogDescription className="text-sm font-medium text-slate-600 flex flex-wrap items-center justify-between gap-2 mt-1.5 w-full">
              <NikDisplay nik={kunjungan?.balita?.nik} className="text-slate-500 text-xs sm:text-sm" />
              {detailKunjungan && (
                <Badge variant="outline" className={`h-5 px-1.5 text-[10px] sm:text-xs shrink-0 ${detailKunjungan.status_pelayanan === 'selesai' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-yellow-50 text-yellow-700 border-yellow-200'}`}>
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
              <Loader2 className="w-10 h-10 animate-spin text-teal-500 mb-4 drop-shadow-sm" />
              <p className="font-medium animate-pulse">Memuat rekam medis kunjungan...</p>
            </div>
          ) : isError || !detailKunjungan ? (
            <div className="flex flex-col items-center justify-center py-12 text-red-500">
              <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-3">
                <Info className="w-8 h-8 text-red-500" />
              </div>
              <p className="font-medium text-lg">Gagal memuat detail kunjungan.</p>
            </div>
          ) : (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Info Umum */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 p-5">
                <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2.5">
                  <span className="p-1.5 bg-teal-50 rounded-lg"><CalendarDays className="w-4 h-4 text-teal-600" /></span>
                  Informasi Kunjungan
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-slate-500 text-xs">Tanggal</p>
                    <p className="font-medium text-slate-800">{formatDate(detailKunjungan.tgl_kunjungan)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Jenis</p>
                    <p className="font-medium text-slate-800 capitalize">{detailKunjungan.jenis_kunjungan?.replace('_', ' ') || '-'}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Usia Balita</p>
                    <p className="font-medium text-slate-800">
                      {detailKunjungan.balita?.tgl_lahir
                        ? calculateAgeInMonths(detailKunjungan.balita.tgl_lahir, detailKunjungan.tgl_kunjungan)
                        : '-'} bulan
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 text-xs">Tempat</p>
                    <p className="font-medium text-slate-800">{detailKunjungan.jadwal_posyandu?.posyandu?.nama_posyandu || 'Posyandu'}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Antropometri (Meja 3 & 4) */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 p-5 flex flex-col">
                  <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2.5">
                    <span className="p-1.5 bg-teal-50 rounded-lg"><Scaling className="w-4 h-4 text-teal-600" /></span>
                    Pengukuran (Antropometri)
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">Berat (KG)</span>
                      <span className="font-medium">{detailKunjungan.berat ? `${detailKunjungan.berat} kg` : '-'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">Tinggi (CM)</span>
                      <span className="font-medium">{detailKunjungan.tinggi ? `${detailKunjungan.tinggi} cm` : '-'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">Cara Ukur TB</span>
                      <span className="font-medium capitalize">{detailKunjungan.cara_ukur || '-'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">Lingkar Kepala (CM)</span>
                      <span className="font-medium">{detailKunjungan.lingkar_kepala ? `${detailKunjungan.lingkar_kepala} cm` : '-'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-2">
                      <span className="text-slate-600">LiLA (CM)</span>
                      <span className="font-medium">{detailKunjungan.lila ? `${detailKunjungan.lila} cm` : '-'}</span>
                    </div>
                    <div className="flex justify-between pb-2">
                      <span className="text-slate-600">Pitting Edema</span>
                      <span className="font-medium">{detailKunjungan.pitting_edema ? `+${detailKunjungan.pitting_edema}` : '-'}</span>
                    </div>
                  </div>


                </div>

                {/* Pelayanan & Tindakan (Meja 5) */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 p-5 flex flex-col">
                  <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2.5">
                    <span className="p-1.5 bg-teal-50 rounded-lg"><ShieldCheck className="w-4 h-4 text-teal-600" /></span>
                    Pelayanan Kesehatan
                  </h3>
                  <div className="space-y-4 text-sm">
                    <div>
                      <span className="text-slate-500 text-xs block mb-1">Imunisasi</span>
                      <p className="font-medium text-slate-800">
                        {detailKunjungan.imunisasi
                          ? (detailKunjungan.detail_imunisasi ? `Ya (${detailKunjungan.detail_imunisasi})` : 'Ya')
                          : 'Tidak'}
                      </p>
                    </div>

                    <div className="flex gap-4">
                      <div className="flex-1">
                        <span className="text-slate-500 text-xs block mb-1">Vitamin A</span>
                        <p className="font-medium text-slate-800">{detailKunjungan.vit_a ? 'Ya' : 'Tidak'}</p>
                      </div>
                      <div className="flex-1">
                        <span className="text-slate-500 text-xs block mb-1">Obat Cacing</span>
                        <p className="font-medium text-slate-800">{detailKunjungan.obat_cacing ? 'Ya' : 'Tidak'}</p>
                      </div>
                    </div>

                    <div className="flex gap-4 border-t border-slate-100 pt-3 mt-3">
                      <div className="flex-1">
                        <span className="text-slate-500 text-xs block mb-1">Checklist Perkembangan</span>
                        <p className="font-medium text-slate-800">{detailKunjungan.checklist_perkembangan_lengkap ? 'Lengkap' : 'Tidak'}</p>
                      </div>
                      <div className="flex-1">
                        <span className="text-slate-500 text-xs block mb-1">Rujuk</span>
                        <p className="font-medium text-slate-800">{detailKunjungan.rujuk ? 'Dirujuk' : 'Tidak'}</p>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-3 mt-3">
                      <span className="text-slate-500 text-xs block mb-1 flex items-center gap-1"><Info className="w-3 h-3" /> Catatan Kesehatan (Jika Sakit)</span>
                      <p className="text-slate-800 bg-slate-50 p-2 rounded border border-slate-100 min-h-[60px]">{detailKunjungan.catatan_kesehatan || 'Tidak ada catatan khusus'}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pemantauan Perkembangan & Gizi */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 p-5">
                <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2.5">
                  <span className="p-1.5 bg-teal-50 rounded-lg"><Bone className="w-4 h-4 text-teal-600" /></span>
                  Penyuluhan & Pemantauan Gizi
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-sm">
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-600">Edukasi / Konseling</span>
                    <span className="font-medium text-slate-800">{detailKunjungan.edukasi ? 'Ya' : 'Tidak'}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-600">Ikut Kelas Ibu Balita</span>
                    <span className="font-medium text-slate-800">{detailKunjungan.kelas_ibu_balita ? 'Ya' : 'Tidak'}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2 md:border-b-0 md:pb-0">
                    <span className="text-slate-600">ASI (Eksklusif)</span>
                    <span className="font-medium text-slate-800">{detailKunjungan.asi_eksklusif ? 'Ya' : 'Tidak'}</span>
                  </div>
                  <div className="flex justify-between md:border-b-0 md:pb-0">
                    <span className="text-slate-600">MPASI / MBS Protein Hewani</span>
                    <span className="font-medium text-slate-800">{detailKunjungan.mpasi_mbs_prohe ? 'Ya' : 'Tidak'}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2 md:border-b-0 md:pb-0">
                    <span className="text-slate-600">MT Pangan Lokal Pemulihan</span>
                    <span className="font-medium text-slate-800">{detailKunjungan.mt_pangan_lokal ? 'Ya' : 'Tidak'}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2 md:border-b-0 md:pb-0">
                    <span className="text-slate-600">MBG</span>
                    <span className="font-medium text-slate-800">{detailKunjungan.mbg ? 'Ya' : 'Tidak'}</span>
                  </div>
                </div>
              </div>

              {/* Evaluasi MPASI */}
              {evaluasiMpasi && (
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-300 p-5">
                  <h3 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2.5">
                    <span className="p-1.5 bg-teal-50 rounded-lg"><Utensils className="w-4 h-4 text-teal-600" /></span>
                    Monitoring MPASI
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm mt-4">
                    {mpasiItems.map(mpasi => {
                      const isChecked = evaluasiMpasi[mpasi.id];
                      return (
                        <div key={mpasi.id} className={`flex items-start gap-2 text-xs ${isChecked ? 'text-teal-700 font-medium' : 'text-slate-400'}`}>
                          {isChecked ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-300 mt-0.5 shrink-0"></div>}
                          <span className="leading-tight break-words flex-1 min-w-0">{mpasi.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <div className={`px-2 py-1 rounded-md text-xs font-medium border ${evaluasiMpasi.dapat_intervensi ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                      {evaluasiMpasi.dapat_intervensi ? '✓ Mendapat Intervensi' : 'Tidak Ada Intervensi'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ResumeKunjunganBalitaDialog;
