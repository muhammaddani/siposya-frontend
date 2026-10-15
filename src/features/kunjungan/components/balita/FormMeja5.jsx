import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { CheckCircle, Loader2, Utensils, Egg, Milk, Wheat, Carrot, Apple, Bean, Drumstick, Droplets } from 'lucide-react';
import api from '@/lib/axios';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { calculateAgeInMonths, parseDate, samaTriwulan, todayLocal, pesanErrorApi, terapkanErrorField } from '@/lib/utils';

const FormMeja5 = ({ kunjunganId, initialData, onSuccess, isReadOnly }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();

  const umurBulan = calculateAgeInMonths(initialData?.balita?.tgl_lahir, initialData?.tgl_kunjungan);

  // Queries for MPASI
  const { data: jadwalMpasiData, isLoading: memuatJadwalMpasi } = useQuery({
    queryKey: ['jadwal-mpasi'],
    queryFn: async () => {
      const res = await api.get('/jadwal-mpasi');
      return res.data.data;
    }
  });

  const { data: historiMpasiData, isLoading: memuatHistoriMpasi } = useQuery({
    queryKey: ['histori-mpasi', initialData?.balita?.id],
    queryFn: async () => {
      const res = await api.get(`/monitoring-mpasi/balita/${initialData.balita.id}`);
      return res.data.data;
    },
    enabled: !!initialData?.balita?.id,
  });

  const referenceDate = initialData?.tgl_kunjungan ? parseDate(initialData.tgl_kunjungan) : new Date();

  const todayString = referenceDate.toDateString();
  const evaluasiHariIni = historiMpasiData?.find(e => parseDate(e.tanggal_monitoring)?.toDateString() === todayString);

  // MPASI Logic
  const activeJadwalMpasi = jadwalMpasiData?.find(
    j => j.jadwal_posyandu_id === initialData?.jadwal_posyandu_id && j.status_acc === 'disetujui'
  );
  const isJadwalMpasiApproved = !!activeJadwalMpasi;
  const isUsiaMpasi = umurBulan >= 6 && umurBulan <= 23;
  const showMpasiForm = isUsiaMpasi && (isJadwalMpasiApproved || !!evaluasiHariIni);

  // Sekali per triwulan kalender (bulan bebas), sama dengan StoreEvaluasiMpasiRequest.
  const isAlreadyEvaluated = historiMpasiData?.some(e => samaTriwulan(e.tanggal_monitoring, referenceDate)) && !evaluasiHariIni;

  // Selama jadwal/riwayat MPASI belum termuat, status "sudah dievaluasi" dan ada-tidaknya jadwal
  // belum diketahui: ceklis bisa terisi untuk anak yang sudah dievaluasi (ditolak BE setelah
  // simpan), atau bagian MPASI belum tampil lalu terlewat. Ceklis & tombol simpan ditahan dulu.
  const memuatDataMpasi = isUsiaMpasi && !isReadOnly && (memuatJadwalMpasi || memuatHistoriMpasi);

  // Deteksi mode edit masa lalu (Historical Edit)
  const isHistorical = initialData?.tgl_kunjungan && parseDate(initialData.tgl_kunjungan).toDateString() !== new Date().toDateString();

  const { register, handleSubmit, setError, watch, reset } = useForm({
    defaultValues: {
      asi_eksklusif: initialData?.asi_eksklusif || false,
      mt_pangan_lokal: initialData?.mt_pangan_lokal || false,
      mpasi_mbs_prohe_sesuai: initialData?.mpasi_mbs_prohe || false,
      mbg: initialData?.mbg || false,
      edukasi: initialData?.edukasi || false,
      kelas_ibu_balita: initialData?.kelas_ibu_balita || false,

      // MPASI Form fields
      mpasi_sereal: false,
      mpasi_kacang: false,
      mpasi_susu: false,
      mpasi_daging_unggas: false,
      mpasi_telur: false,
      mpasi_buah_sayur_vita: false,
      mpasi_buah_sayur_lain: false,
      evaluasi_asi: false,
      dapat_intervensi: false,
    }
  });

  useEffect(() => {
    if (evaluasiHariIni) {
      reset({
        asi_eksklusif: initialData?.asi_eksklusif || false,
        mt_pangan_lokal: initialData?.mt_pangan_lokal || false,
        mpasi_mbs_prohe_sesuai: initialData?.mpasi_mbs_prohe || false,
        mbg: initialData?.mbg || false,
        edukasi: initialData?.edukasi || false,
        kelas_ibu_balita: initialData?.kelas_ibu_balita || false,
        mpasi_sereal: evaluasiHariIni.mpasi_sereal || false,
        mpasi_kacang: evaluasiHariIni.mpasi_kacang || false,
        mpasi_susu: evaluasiHariIni.mpasi_susu || false,
        mpasi_daging_unggas: evaluasiHariIni.mpasi_daging_unggas || false,
        mpasi_telur: evaluasiHariIni.mpasi_telur || false,
        mpasi_buah_sayur_vita: evaluasiHariIni.mpasi_buah_sayur_vita || false,
        mpasi_buah_sayur_lain: evaluasiHariIni.mpasi_buah_sayur_lain || false,
        evaluasi_asi: evaluasiHariIni.asi || false,
        dapat_intervensi: evaluasiHariIni.dapat_intervensi || false,
      });
    }
  }, [evaluasiHariIni, initialData, reset]);

  const MpasiCard = ({ name, label, icon: Icon, disabled }) => {
    // eslint-disable-next-line
    const watchVal = watch(name);
    const isDisabled = disabled || isHistorical || isReadOnly || memuatDataMpasi;
    return (
      <label className={`relative flex flex-col items-center justify-center p-3 sm:p-4 rounded-xl border-2 cursor-pointer transition-all ${watchVal ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:border-slate-300'
        } ${isDisabled ? 'opacity-60 cursor-not-allowed pointer-events-none grayscale-[30%]' : ''}`}>
        <input type="checkbox" className="sr-only" {...register(name)} disabled={isDisabled} />
        <Icon className={`w-7 h-7 mb-2 ${watchVal ? 'text-emerald-600' : 'text-slate-400'}`} />
        <span className="text-xs font-semibold text-center leading-tight">{label}</span>
      </label>
    );
  };

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      // 1. Submit MPASI if form is shown, not yet evaluated, AND not historical
      if (showMpasiForm && !isAlreadyEvaluated && !isHistorical && !isReadOnly) {
        try {
          const mpasiPayload = {
            balita_id: initialData?.balita?.id,
            jadwal_mpasi_id: activeJadwalMpasi?.id,
            tanggal_monitoring: initialData?.tgl_kunjungan || todayLocal(),
            asi: data.evaluasi_asi,
            mpasi_sereal: data.mpasi_sereal,
            mpasi_kacang: data.mpasi_kacang,
            mpasi_susu: data.mpasi_susu,
            mpasi_daging_unggas: data.mpasi_daging_unggas,
            mpasi_telur: data.mpasi_telur,
            mpasi_buah_sayur_vita: data.mpasi_buah_sayur_vita,
            mpasi_buah_sayur_lain: data.mpasi_buah_sayur_lain,
            dapat_intervensi: data.dapat_intervensi
          };
          if (evaluasiHariIni) {
            await api.put(`/monitoring-mpasi/${evaluasiHariIni.id}`, mpasiPayload);
          } else {
            await api.post('/monitoring-mpasi', mpasiPayload);
          }
          queryClient.invalidateQueries({ queryKey: ['histori-mpasi', initialData?.balita?.id] });
          queryClient.invalidateQueries({ queryKey: ['sasaran', 'balita'] });
        } catch (mpasiError) {
          if (mpasiError.response?.status === 422) {
            throw new Error(mpasiError.response?.data?.message || 'Gagal menyimpan evaluasi MPASI', { cause: mpasiError });
          }
          // Error lain (mis. 403: role tidak berhak mengisi MPASI saat sesi live) tidak memblokir
          // penyelesaian Meja 5, tetapi petugas harus tahu MPASI tidak tersimpan.
          console.error("Gagal menyimpan MPASI:", mpasiError);
          toast.warning(`Evaluasi MPASI tidak tersimpan: ${mpasiError.response?.data?.message || 'kesalahan jaringan/server'}. Data penyuluhan tetap disimpan.`, { duration: 8000 });
        }
      }

      // 2. Submit Kunjungan (Edukasi)
      const edukasiPayload = {
        asi_eksklusif: data.asi_eksklusif,
        mt_pangan_lokal: data.mt_pangan_lokal,
        mpasi_mbs_prohe_sesuai: data.mpasi_mbs_prohe_sesuai,
        mbg: data.mbg,
        edukasi: data.edukasi,
        kelas_ibu_balita: data.kelas_ibu_balita
      };

      await api.put(`/kunjungan/balita/${kunjunganId}/edukasi`, edukasiPayload);
      toast.success('Penyuluhan selesai. Kunjungan tuntas!');
      onSuccess();
    } catch (error) {
      // Pesan BE didahulukan; dulu teks axios ("Request failed with status code 403") menutupi
      // alasan seperti "Langkah 5 hanya boleh dilakukan oleh Kader" atau "data dikunci".
      if (terapkanErrorField(error, setError)) {
        toast.error('Terdapat isian yang tidak valid, mohon periksa form.');
      } else {
        toast.error(pesanErrorApi(error, 'Terjadi kesalahan saat menyimpan data.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-6 py-4">
      <div className="space-y-3">
        {/* Row 1: Edukasi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center space-x-2 bg-emerald-50 p-3 rounded-lg border border-emerald-200">
            <input type="checkbox" disabled={isReadOnly} {...register('edukasi')} className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4" />
            <span className="text-sm font-medium">Edukasi / Konseling</span>
          </label>
          <label className="flex items-center space-x-2 bg-emerald-50 p-3 rounded-lg border border-emerald-200">
            <input type="checkbox" disabled={isReadOnly} {...register('kelas_ibu_balita')} className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4" />
            <span className="text-sm font-medium">Ikut Kelas Ibu Balita</span>
          </label>
        </div>

        {/* Row 2: ASI & MPASI */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
          <div className="space-y-1.5">
            <label className="flex items-center space-x-2 bg-blue-50 p-3 rounded-lg border border-blue-200">
              <input type="checkbox" disabled={isReadOnly || umurBulan > 24} {...register('asi_eksklusif')} className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4" />
              <span className="text-sm font-medium">ASI (Eksklusif)</span>
            </label>
            {umurBulan > 24 && <span className="text-xs font-medium text-rose-500 block">(Hanya untuk usia ≤24 bulan)</span>}
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center space-x-2 bg-blue-50 p-3 rounded-lg border border-blue-200">
              <input type="checkbox" disabled={isReadOnly || umurBulan < 6} {...register('mpasi_mbs_prohe_sesuai')} className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4" />
              <span className="text-sm font-medium">MPASI / MBS Kaya Protein Hewani</span>
            </label>
            {umurBulan < 6 && <span className="text-xs font-medium text-rose-500 block">(Hanya untuk usia ≥6 bulan)</span>}
          </div>
        </div>

        {/* Row 3: Pangan Lokal & MBG */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
          <label className="flex items-center space-x-2 bg-blue-50 p-3 rounded-lg border border-blue-200">
            <input type="checkbox" disabled={isReadOnly} {...register('mt_pangan_lokal')} className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4" />
            <span className="text-sm font-medium">MT Pangan Lokal Pemulihan</span>
          </label>
          <label className="flex items-center space-x-2 bg-purple-50 p-3 rounded-lg border border-purple-200">
            <input type="checkbox" disabled={isReadOnly} {...register('mbg')} className="rounded text-purple-600 focus:ring-purple-500 h-4 w-4" />
            <span className="text-sm font-medium">MBG</span>
          </label>
        </div>
      </div>

      {/* Formulir Monitoring MPASI (Kondisional) */}
      {showMpasiForm && (
        <div className="space-y-4 pt-4 border-t border-slate-200">
          <div className="flex items-start sm:items-center justify-between flex-col sm:flex-row gap-2">
            <div>
              <h4 className="font-bold text-base text-slate-800 flex items-center gap-2">
                <Utensils className="w-5 h-5 text-emerald-600" />
                Monitoring MPASI
              </h4>
            </div>
            {isAlreadyEvaluated && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold border border-emerald-200">
                <CheckCircle className="w-4 h-4" />
                Sudah Dievaluasi Triwulan Ini
              </span>
            )}
          </div>

          {isHistorical && !evaluasiHariIni && !isAlreadyEvaluated && (
            // Dulu ceklis nonaktif tanpa penjelasan dan MPASI dilewati diam-diam saat disimpan.
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Evaluasi MPASI hanya dapat dicatat pada hari kunjungan. Kunjungan ini tercatat pada tanggal lain, sehingga MPASI tidak ikut disimpan.
            </p>
          )}

          <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-100">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              <MpasiCard name="evaluasi_asi" label="ASI (Air Susu Ibu)" icon={Droplets} disabled={isReadOnly || isAlreadyEvaluated || isHistorical} />
              <MpasiCard name="mpasi_sereal" label="Biji-bijian, Akar, Umbi" icon={Wheat} disabled={isReadOnly || isAlreadyEvaluated || isHistorical} />
              <MpasiCard name="mpasi_kacang" label="Kacang-kacangan" icon={Bean} disabled={isReadOnly || isAlreadyEvaluated || isHistorical} />
              <MpasiCard name="mpasi_susu" label="Susu / Produk Olahan" icon={Milk} disabled={isReadOnly || isAlreadyEvaluated || isHistorical} />
              <MpasiCard name="mpasi_daging_unggas" label="Daging, Ikan, Unggas" icon={Drumstick} disabled={isReadOnly || isAlreadyEvaluated || isHistorical} />
              <MpasiCard name="mpasi_telur" label="Telur" icon={Egg} disabled={isReadOnly || isAlreadyEvaluated || isHistorical} />
              <MpasiCard name="mpasi_buah_sayur_vita" label="Buah/Sayur Kaya Vit A" icon={Carrot} disabled={isReadOnly || isAlreadyEvaluated || isHistorical} />
              <MpasiCard name="mpasi_buah_sayur_lain" label="Buah/Sayur Lainnya" icon={Apple} disabled={isReadOnly || isAlreadyEvaluated || isHistorical} />
            </div>

            <div className="mt-4 p-3 bg-white rounded-xl border border-slate-200">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input type="checkbox" disabled={isReadOnly || isAlreadyEvaluated || isHistorical || memuatDataMpasi} {...register('dapat_intervensi')} className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4" />
                <span className="text-sm font-medium text-slate-700">Mendapat Intervensi Gizi (MT / Formula)</span>
              </label>
            </div>


          </div>
        </div>
      )}

      {!isReadOnly && (
        <Button type="submit" disabled={isSubmitting || memuatDataMpasi} className="w-full bg-purple-600 hover:bg-purple-700 text-white mt-4">
          {isSubmitting || memuatDataMpasi ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
          {memuatDataMpasi ? 'Memuat data MPASI...' : 'Simpan Evaluasi & Edukasi'}
        </Button>
      )}
    </form>
  );
};

export default FormMeja5;
