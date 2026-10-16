import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Users, AlertTriangle, RefreshCw, Search, CheckCircle2, Loader2, X } from 'lucide-react';
import api from '@/lib/axios';
import { toast } from 'sonner';
import useAuthStore from '@/store/authStore';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { NikDisplay } from '@/components/ui/NikDisplay';
import { calculateAgeInMonths, formatUsiaKehamilan, calculateNifasAgeDays, todayLocal, formatDate } from '@/lib/utils';
import PelayananBalitaDrawer from './PelayananBalitaDrawer';
import PelayananBumilDrawer from './PelayananBumilDrawer';
import PelayananNifasDrawer from './PelayananNifasDrawer';

const WhatsAppIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
  </svg>
);


/**
 * Info kelayakan kunjungan rumah dari BE (dinilai pada tanggal kunjungan rumah = hari ini):
 * alasan bila tidak bisa, atau penanda bila masa berlakunya habis sebelum akhir bulan.
 */
const InfoKunjunganRumah = ({ item }) => {
  if (item.bisa_kunjungan_rumah === false) {
    return <p className="text-[11px] leading-tight text-rose-600 max-w-[160px] text-right">{item.alasan_tidak_bisa_kunjungan_rumah}</p>;
  }
  if (!item.batas_kunjungan_rumah) return null;
  return item.batas_kunjungan_rumah === todayLocal()
    ? <p className="text-[11px] font-semibold text-amber-700 text-right">Hanya bisa hari ini</p>
    : <p className="text-[11px] text-slate-500 text-right">Bisa s.d. {formatDate(item.batas_kunjungan_rumah)}</p>;
};

const DaftarMangkir = () => {
  const { activePosyanduId, user } = useAuthStore();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch] = useDebounce(searchTerm, 500);
  const [isSubmitting, setIsSubmitting] = useState(null);
  // Kunjungan Rumah tidak bisa dibatalkan dari aplikasi, jadi selalu dikonfirmasi dulu.
  const [konfirmasiSweeping, setKonfirmasiSweeping] = useState(null); // { id, tipe, nama }
  
  // State untuk Sweeping
  const [sweepingBalitaKunjungan, setSweepingBalitaKunjungan] = useState(null);
  const [sweepingBumilKunjungan, setSweepingBumilKunjungan] = useState(null);
  const [sweepingNifasKunjungan, setSweepingNifasKunjungan] = useState(null);

  const { data: rawData, isLoading: loading } = useQuery({
    queryKey: ['antrean', 'mangkir', activePosyanduId],
    queryFn: async () => {
      const res = await api.get('/antrean/mangkir', {
        params: activePosyanduId ? { posyandu_id: activePosyanduId } : {}
      });
      return res.data.data;
    },
    refetchInterval: 30000, // Refresh setiap 30 detik (opsional)
  });

  const data = rawData || { balita: [], ibu_hamil: [], ibu_nifas: [] };

  const filterBySearch = (items, type) => {
    if (!debouncedSearch || !items) return items || [];
    const s = debouncedSearch.toLowerCase();
    return items.filter(item => {
      const nama = (type === 'balita' ? item.nama_anak : item.nama_ibu).toLowerCase();
      return nama.includes(s) || (item.nik && item.nik.includes(s));
    });
  };

  const filteredBalita = filterBySearch(data.balita, 'balita');
  const filteredBumil = filterBySearch(data.ibu_hamil, 'bumil');
  const filteredNifas = filterBySearch(data.ibu_nifas, 'nifas');

  const totalMangkir = filteredBalita.length + filteredBumil.length + filteredNifas.length;

  const handleHubungiWa = (nama, noHp, tipe, isPermanen = false) => {
    if (!noHp) {
      toast.error('Nomor WhatsApp tidak tersedia untuk sasaran ini.');
      return;
    }

    // Format nomor HP ke format internasional (misal 0812... menjadi 62812...)
    let formattedHp = noHp.replace(/\D/g, '');
    if (formattedHp.startsWith('0')) {
      formattedHp = '62' + formattedHp.substring(1);
    }

    let sasaranName = 'Balita';
    if (tipe === 'bumil') sasaranName = 'Ibu Hamil';
    if (tipe === 'nifas') sasaranName = 'Ibu Nifas';

    const pesan = isPermanen
      ? `Halo Bapak/Ibu dari ${nama}, kami dari Posyandu ingin menanyakan kabar karena ${nama} belum hadir pada jadwal pelayanan Posyandu (${sasaranName}) bulan ini. Petugas kami dapat melakukan kunjungan rumah. Terima kasih!`
      : `Halo Bapak/Ibu dari ${nama}, kami dari Posyandu mengingatkan bahwa hari ini ada jadwal pelayanan Posyandu (${sasaranName}). Kami tunggu kehadirannya ya, terima kasih!`;
    const waUrl = `https://wa.me/${formattedHp}?text=${encodeURIComponent(pesan)}`;

    window.open(waUrl, '_blank');
  };

  const handleCheckIn = async (id, tipe) => {
    setIsSubmitting(`${tipe}-${id}`);
    try {
      let endpoint = '/kunjungan/balita/check-in';
      if (tipe === 'bumil') endpoint = '/kunjungan/bumil/check-in';
      if (tipe === 'nifas') endpoint = '/kunjungan/nifas/check-in';

      await api.post(endpoint, { id });
      toast.success(`Sasaran berhasil check-in`);
      queryClient.invalidateQueries({ queryKey: ['antrean', 'mangkir'] });
      queryClient.invalidateQueries({ queryKey: ['antrean', 'antri_meja_2'] });
      queryClient.invalidateQueries({ queryKey: ['antrean', 'hari-ini'] });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal melakukan check-in.');
    } finally {
      setIsSubmitting(null);
    }
  };

  const handleKunjunganRumah = async (kunjunganId, tipe) => {
    setIsSubmitting(`${tipe}-${kunjunganId}`);
    try {
      let endpoint = `/kunjungan/balita/${kunjunganId}/mulai-sweeping`;
      if (tipe === 'bumil') endpoint = `/kunjungan/bumil/${kunjunganId}/mulai-sweeping`;
      if (tipe === 'nifas') endpoint = `/kunjungan/nifas/${kunjunganId}/mulai-sweeping`;

      const res = await api.put(endpoint);
      toast.success(`Mode Sweeping dimulai. Silakan isi data pelayanan.`);
      
      // Update antrean agar muncul di tab
      queryClient.invalidateQueries({ queryKey: ['antrean', 'mangkir'] });
      queryClient.invalidateQueries({ queryKey: ['antrean', 'hari-ini'] });
      
      // Buka modal pelayanan
      if (tipe === 'balita') {
        setSweepingBalitaKunjungan(res.data.data);
      } else if (tipe === 'bumil') {
        setSweepingBumilKunjungan(res.data.data);
      } else {
        setSweepingNifasKunjungan(res.data.data);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal memulai kunjungan rumah.');
    } finally {
      setIsSubmitting(null);
    }
  };

  if (loading && totalMangkir === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin text-teal-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Cari nama atau NIK..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 pr-9 bg-white h-9"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {totalMangkir > 0 && (
          <div className="hidden md:flex items-center gap-2 text-amber-600 bg-amber-50 px-4 py-2 rounded-lg border border-amber-200 shrink-0">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span className="font-semibold text-sm">
              Terdapat sasaran yang belum hadir.
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Kolom Balita */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="bg-slate-50 border-b border-slate-100 py-3">
            <CardTitle className="text-base flex items-center gap-2 text-slate-800">
              <Users className="w-5 h-5 text-teal-600" />
              Balita Belum Hadir ({filteredBalita.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {filteredBalita.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                Tidak ada balita yang sesuai kriteria pencarian.
              </div>
            ) : (
              <ul className="@container divide-y divide-slate-100">
                {filteredBalita.map((b, index) => (
                  <li key={b.nik} className="p-4 flex flex-col gap-3 @sm:flex-row @sm:items-center @sm:justify-between hover:bg-slate-50 transition-colors">
                    <div className="min-w-0 flex-1 @sm:pr-3 flex items-start gap-2">
                      <span className="bg-slate-100 text-slate-500 text-xs font-bold px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                        #{index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 text-sm break-words">{b.nama_anak}</p>
                        <NikDisplay nik={b.nik} className="mt-0.5 text-slate-500" />
                        <p className="text-xs text-slate-500 mt-0.5 break-words">Usia: <span className="font-medium text-slate-700">{b.tgl_lahir ? calculateAgeInMonths(b.tgl_lahir) : '-'} bulan</span></p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 @sm:flex @sm:flex-col-reverse @sm:shrink-0 @sm:min-w-[130px]">

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleHubungiWa(b.nama_anak, b.hp_ortu, 'balita', b.is_permanen)}
                        className="h-8 w-full flex items-center justify-center text-emerald-600 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 shadow-sm rounded-md"
                        disabled={!b.hp_ortu}
                        title="Hubungi via WhatsApp"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 mr-1.5" />
                        <span className="text-xs">Hubungi WA</span>
                      </Button>
                      {b.is_permanen ? (
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                        <Button size="sm" className="bg-amber-600 hover:bg-amber-700 h-8 w-full" title={b.alasan_tidak_bisa_kunjungan_rumah || undefined} disabled={!['kader', 'bidan', 'nakes'].includes(user?.role) || b.bisa_kunjungan_rumah === false || isSubmitting === `balita-${b.kunjungan_id}`} onClick={() => setKonfirmasiSweeping({ id: b.kunjungan_id, tipe: 'balita', nama: b.nama_anak })}>
                          {isSubmitting === `balita-${b.kunjungan_id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <span className="text-xs">Kunjungan Rumah</span>}
                        </Button>
                        <InfoKunjunganRumah item={b} />
                        </div>
                      ) : isSubmitting === `balita-${b.id}` ? (
                        <Button size="sm" className="bg-teal-600 hover:bg-teal-700 h-8 opacity-70 w-full" disabled>
                          <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /><span className="text-xs">Memproses...</span>
                        </Button>
                      ) : (
                        <AlertDialog>
                          <AlertDialogTrigger render={<Button size="sm" className="bg-teal-600 hover:bg-teal-700 h-8 w-full" disabled={user?.role !== 'kader'} />}>
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /><span className="text-xs">Hadir</span>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Konfirmasi Kehadiran Balita</AlertDialogTitle>
                              <AlertDialogDescription>
                                Apakah Anda yakin ingin mencatat kehadiran <b>{b.nama_anak}</b> hari ini?
                                Balita ini akan otomatis masuk ke antrean <b>Ukur</b>.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Batal</AlertDialogCancel>
                              <AlertDialogAction 
                                className="bg-teal-600 hover:bg-teal-700" 
                                onClick={() => handleCheckIn(b.id, 'balita')}
                              >
                                Ya, Check-in
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Kolom Ibu Hamil */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="bg-slate-50 border-b border-slate-100 py-3">
            <CardTitle className="text-base flex items-center gap-2 text-slate-800">
              <Users className="w-5 h-5 text-pink-600" />
              Ibu Hamil Belum Hadir ({filteredBumil.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {filteredBumil.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                Tidak ada ibu hamil yang sesuai kriteria pencarian.
              </div>
            ) : (
              <ul className="@container divide-y divide-slate-100">
                {filteredBumil.map((b, index) => (
                  <li key={b.nik} className="p-4 flex flex-col gap-3 @sm:flex-row @sm:items-center @sm:justify-between hover:bg-slate-50 transition-colors">
                    <div className="min-w-0 flex-1 @sm:pr-3 flex items-start gap-2">
                      <span className="bg-pink-50 text-pink-600 text-xs font-bold px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                        #{index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 text-sm break-words">{b.nama_ibu}</p>
                        <NikDisplay nik={b.nik} className="mt-0.5 text-slate-500" />
                        <p className="text-xs text-slate-500 mt-0.5 break-words">Usia Kandungan: <span className="font-medium text-slate-700">{formatUsiaKehamilan(b.kehamilan_aktif?.hpht || b.hpht_pendaftaran)}</span></p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 @sm:flex @sm:flex-col-reverse @sm:shrink-0 @sm:min-w-[130px]">

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleHubungiWa(b.nama_ibu, b.no_telp, 'bumil', b.is_permanen)}
                        className="h-8 w-full flex items-center justify-center text-emerald-600 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 shadow-sm rounded-md"
                        disabled={!b.no_telp}
                        title="Hubungi via WhatsApp"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 mr-1.5" />
                        <span className="text-xs">Hubungi WA</span>
                      </Button>
                      {b.is_permanen ? (
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                        <Button size="sm" className="bg-amber-600 hover:bg-amber-700 h-8 w-full" title={b.alasan_tidak_bisa_kunjungan_rumah || undefined} disabled={!['kader', 'bidan', 'nakes'].includes(user?.role) || b.bisa_kunjungan_rumah === false || isSubmitting === `bumil-${b.kunjungan_id}`} onClick={() => setKonfirmasiSweeping({ id: b.kunjungan_id, tipe: 'bumil', nama: b.nama_ibu })}>
                          {isSubmitting === `bumil-${b.kunjungan_id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <span className="text-xs">Kunjungan Rumah</span>}
                        </Button>
                        <InfoKunjunganRumah item={b} />
                        </div>
                      ) : isSubmitting === `bumil-${b.id}` ? (
                        <Button size="sm" className="bg-pink-600 hover:bg-pink-700 h-8 opacity-70 w-full" disabled>
                          <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /><span className="text-xs">Memproses...</span>
                        </Button>
                      ) : (
                        <AlertDialog>
                          <AlertDialogTrigger render={<Button size="sm" className="bg-pink-600 hover:bg-pink-700 h-8 w-full" disabled={user?.role !== 'kader'} />}>
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /><span className="text-xs">Hadir</span>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Konfirmasi Kehadiran Ibu Hamil</AlertDialogTitle>
                              <AlertDialogDescription>
                                Apakah Anda yakin ingin mencatat kehadiran <b>{b.nama_ibu}</b> hari ini?
                                Ibu Hamil ini akan otomatis masuk ke antrean <b>Ukur</b>.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Batal</AlertDialogCancel>
                              <AlertDialogAction 
                                className="bg-pink-600 hover:bg-pink-700" 
                                onClick={() => handleCheckIn(b.id, 'bumil')}
                              >
                                Ya, Check-in
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Kolom Ibu Nifas */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="bg-slate-50 border-b border-slate-100 py-3">
            <CardTitle className="text-base flex items-center gap-2 text-slate-800">
              <Users className="w-5 h-5 text-purple-600" />
              Ibu Nifas Belum Hadir ({filteredNifas.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {filteredNifas.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                Tidak ada ibu nifas yang sesuai kriteria pencarian.
              </div>
            ) : (
              <ul className="@container divide-y divide-slate-100">
                {filteredNifas.map((item, index) => (
                  <li key={item.nik} className="p-4 flex flex-col gap-3 @sm:flex-row @sm:items-center @sm:justify-between hover:bg-slate-50 transition-colors">
                    <div className="min-w-0 flex-1 @sm:pr-3 flex items-start gap-2">
                      <span className="bg-purple-50 text-purple-600 text-xs font-bold px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                        #{index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 text-sm break-words">{item.nama_ibu}</p>
                        <NikDisplay nik={item.nik} className="mt-0.5 text-slate-500" />
                        <p className="text-xs text-slate-500 mt-0.5 break-words">Usia Nifas: <span className="font-medium text-slate-700">{item.kehamilans?.[0]?.tanggal_selesai ? `${calculateNifasAgeDays(item.kehamilans[0].tanggal_selesai)} Hari` : '-'}</span></p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 @sm:flex @sm:flex-col-reverse @sm:shrink-0 @sm:min-w-[130px]">

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleHubungiWa(item.nama_ibu, item.no_telp, 'nifas', item.is_permanen)}
                        className="h-8 w-full flex items-center justify-center text-emerald-600 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 shadow-sm rounded-md"
                        disabled={!item.no_telp}
                        title="Hubungi via WhatsApp"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 mr-1.5" />
                        <span className="text-xs">Hubungi WA</span>
                      </Button>
                      {item.is_permanen ? (
                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                        <Button size="sm" className="bg-amber-600 hover:bg-amber-700 h-8 w-full" title={item.alasan_tidak_bisa_kunjungan_rumah || undefined} disabled={!['kader', 'bidan', 'nakes'].includes(user?.role) || item.bisa_kunjungan_rumah === false || isSubmitting === `nifas-${item.kunjungan_id}`} onClick={() => setKonfirmasiSweeping({ id: item.kunjungan_id, tipe: 'nifas', nama: item.nama_ibu })}>
                          {isSubmitting === `nifas-${item.kunjungan_id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <span className="text-xs">Kunjungan Rumah</span>}
                        </Button>
                        <InfoKunjunganRumah item={item} />
                        </div>
                      ) : isSubmitting === `nifas-${item.id}` ? (
                        <Button size="sm" className="bg-purple-600 hover:bg-purple-700 h-8 opacity-70 w-full" disabled>
                          <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /><span className="text-xs">Memproses...</span>
                        </Button>
                      ) : (
                        <AlertDialog>
                          <AlertDialogTrigger render={<Button size="sm" className="bg-purple-600 hover:bg-purple-700 h-8 w-full" disabled={user?.role !== 'kader'} />}>
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /><span className="text-xs">Hadir</span>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Konfirmasi Kehadiran Ibu Nifas</AlertDialogTitle>
                              <AlertDialogDescription>
                                Apakah Anda yakin ingin mencatat kehadiran <b>{item.nama_ibu}</b> hari ini?
                                Ibu Nifas ini akan otomatis masuk ke antrean <b>Ukur</b>.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Batal</AlertDialogCancel>
                              <AlertDialogAction 
                                className="bg-purple-600 hover:bg-purple-700" 
                                onClick={() => handleCheckIn(item.id, 'nifas')}
                              >
                                Ya, Check-in
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Drawer Pelayanan Balita (Mode Sweeping) */}
      <PelayananBalitaDrawer
        isOpen={!!sweepingBalitaKunjungan}
        onClose={() => setSweepingBalitaKunjungan(null)}
        kunjungan={sweepingBalitaKunjungan}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['antrean'] });
        }}
        isReadOnly={user?.role === 'petugas_gizi'}
      />

      <AlertDialog open={!!konfirmasiSweeping} onOpenChange={(open) => { if (!open) setKonfirmasiSweeping(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mulai Kunjungan Rumah?</AlertDialogTitle>
            <AlertDialogDescription render={<div />} className="space-y-2">
              <p>Mulai kunjungan rumah (sweeping) untuk <b>{konfirmasiSweeping?.nama}</b>?</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Status berubah menjadi <b>Kunjungan Rumah</b> dan sasaran masuk antrean pelayanan.</li>
                <li>Bila belum ada pengukuran, tanggal kunjungan dicatat <b>hari ini</b>.</li>
                <li>Tindakan ini <b>tidak dapat dibatalkan</b> dari aplikasi.</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              className="bg-amber-600 hover:bg-amber-700"
              onClick={() => {
                const { id, tipe } = konfirmasiSweeping;
                setKonfirmasiSweeping(null);
                handleKunjunganRumah(id, tipe);
              }}
            >
              Ya, Mulai Kunjungan Rumah
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Drawer Pelayanan Bumil (Mode Sweeping) */}
      <PelayananBumilDrawer
        isOpen={!!sweepingBumilKunjungan}
        onClose={() => setSweepingBumilKunjungan(null)}
        kunjungan={sweepingBumilKunjungan}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['antrean'] });
        }}
        isReadOnly={user?.role === 'petugas_gizi'}
      />

      <PelayananNifasDrawer
        isOpen={!!sweepingNifasKunjungan}
        onClose={() => setSweepingNifasKunjungan(null)}
        kunjungan={sweepingNifasKunjungan}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['antrean'] });
        }}
        isReadOnly={user?.role === 'petugas_gizi'}
      />
    </div>
  );
};

export default DaftarMangkir;
