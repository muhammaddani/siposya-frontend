import { useEffect, useState, useCallback } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { Save, Loader2 } from 'lucide-react';
import api from '@/lib/axios';
import DialogKemungkinanDobel from './DialogKemungkinanDobel';
import { useAuth } from '@/hooks/useAuth';
import { usePosyandu } from '@/hooks/useMasterData';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { todayLocal, pesanErrorApi, terapkanErrorField } from '@/lib/utils';

const getBumilSchema = (requirePregnancy) => z.object({
  nik: z.string().length(16, 'NIK harus tepat 16 digit angka').regex(/^\d+$/, 'NIK hanya boleh berisi angka'),
  no_kk: z.string().length(16, 'No KK harus tepat 16 digit').regex(/^\d+$/, 'No KK hanya boleh berisi angka').nullish().or(z.literal('')),
  nama_ibu: z.string().min(2, 'Nama minimal 2 karakter').max(100, 'Nama maksimal 100 karakter'),
  tanggal_lahir: z.string().min(1, 'Tanggal lahir wajib diisi'),
  no_telp: z.string().max(20, 'Nomor telp terlalu panjang').nullish().or(z.literal('')),
  nama_suami: z.string().max(100, 'Nama maksimal 100 karakter').nullish().or(z.literal('')),
  riwayat_penyakit: z.string().nullish().or(z.literal('')),
  alergi: z.string().nullish().or(z.literal('')),
  nik_suami: z.string().refine(val => !val || (val.length === 16 && /^\d+$/.test(val)), { message: 'NIK Suami harus 16 digit angka' }).nullish().or(z.literal('')),
  alamat_lengkap: z.string().min(5, 'Alamat wajib diisi'),
  posyandu_id: z.coerce.number().min(1, 'Pilih Posyandu'),
  nagari_id: z.coerce.number().nullish(),

  // Kehamilan opsional jika sedang tidak hamil
  kehamilan_ke: requirePregnancy ? z.coerce.number().min(1, 'Kehamilan ke- minimal 1') : z.union([z.literal(''), z.literal(null), z.coerce.number()]).nullish(),
  jarak_tahun: z.union([z.literal(''), z.literal(null), z.coerce.number().min(0, 'Minimal 0')]).nullish(),
  jarak_bulan: z.union([z.literal(''), z.literal(null), z.coerce.number().min(0, 'Minimal 0').max(11, 'Maksimal 11')]).nullish(),
  berat_badan_sebelum_hamil: z.union([z.literal(''), z.literal(null), z.coerce.number().min(30, 'Tidak valid').max(150, 'Tidak valid')]).nullish(),
  tinggi_badan: z.union([z.literal(''), z.literal(null), z.coerce.number().min(100, 'Tidak valid').max(200, 'Tidak valid')]).nullish(),
  lila_baseline: z.union([z.literal(''), z.literal(null), z.coerce.number().min(15, 'Tidak valid').max(50, 'Tidak valid')]).nullish(),
  hpht_pendaftaran: requirePregnancy ? z.string().min(1, 'Tgl HPHT wajib diisi') : z.string().nullish().or(z.literal('')),
  kepemilikan_buku_kia: requirePregnancy 
    ? z.coerce.string().min(1, "Pilih status kepemilikan KIA").transform(Number)
    : z.any().optional().transform(v => (v === "" || v === null || v === "null" || v === undefined) ? null : Number(v)),
});

const BumilForm = ({ isOpen, onClose, onSuccess, id = null, isNewPregnancy = false, readOnly = false, onBukaDataLama }) => {
  const { user } = useAuth();
  const { data: posyandus = [] } = usePosyandu();

  // Filter posyandu sesuai role user
  const globalRoles = ['admin', 'kepala_puskesmas', 'koordinator_imunisasi', 'koordinator_gizi', 'nakes', 'petugas_gizi'];
  const filteredPosyandus = user && globalRoles.includes(user.role) ? posyandus : (user?.posyandus || []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasActivePregnancy, setHasActivePregnancy] = useState(false);
  
  // State for Restore Mutasi
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [pendingRestoreData, setPendingRestoreData] = useState(null);
  // Kemungkinan data dobel (identitas sama, NIK berbeda) sebelum pendaftaran baru.
  const [kandidatDobel, setKandidatDobel] = useState(null); // { kandidat, payload }

  // Jika sedang menambah user baru, atau daftar kehamilan baru, atau punya kehamilan aktif
  const requirePregnancy = !id || isNewPregnancy || hasActivePregnancy;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    setError,
    setValue,
    getValues,
    control,
  } = useForm({
    resolver: (data, context, options) => zodResolver(getBumilSchema(requirePregnancy))(data, context, options),
    defaultValues: {
      kepemilikan_buku_kia: '' // Kosongkan agar memaksa user memilih
    }
  });

  const fetchBumil = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await api.get(`/sasaran/bumil/${id}`);
      // Cek apakah ada data kehamilan aktif (misal lewat adanya field kehamilan_ke atau hpht_pendaftaran)
      setHasActivePregnancy(!!response.data.data.kehamilan_ke);
      reset(response.data.data);
    } catch (error) {
      console.error(error);
      toast.error('Gagal memuat data Ibu Hamil.');
      onClose();
    } finally {
      setIsLoading(false);
    }
  }, [id, reset, onClose]);

  useEffect(() => {
    if (isOpen && id) {
      fetchBumil();
    } else if (isOpen && !id) {
      reset({
        kepemilikan_buku_kia: '',
        posyandu_id: user?.posyandus?.[0]?.id || '',
        nagari_id: user?.posyandus?.[0]?.nagari_id || ''
      });
    }
  }, [isOpen, id, fetchBumil, reset, user]);

  const watchNik = useWatch({ control, name: 'nik' });
  const [isCheckingNik, setIsCheckingNik] = useState(false);

  useEffect(() => {
    if (!id && watchNik && watchNik.length === 16 && /^\d+$/.test(watchNik)) {
      const checkNik = async () => {
        setIsCheckingNik(true);
        try {
          const response = await api.get(`/sasaran/check-nik/${watchNik}`);
          const data = response.data?.data;
          
          if (data?.is_exists && data.tipe_sasaran !== 'ibu_hamil') {
            // NIK milik sasaran jenis lain (mis. NIK ibu diketik di kolom NIK anak): bukan alur mutasi.
            toast.warning(`NIK ini tercatat sebagai NIK balita (${data.nama}). Pastikan NIK yang diisi benar.`);
          } else if (data?.is_exists) {
            if (data.status === 'soft_deleted') {
              setPendingRestoreData({
                nik: watchNik,
                posyandu_id: getValues('posyandu_id')
              });
              setShowRestoreModal(true);
            } else if (data.status === 'aktif') {
              const currentPosyanduId = parseInt(getValues('posyandu_id'));
              if (data.posyandu_id === currentPosyanduId) {
                 toast.error(`Perhatian: Sasaran atas nama ${data.nama} sudah terdaftar AKTIF di Posyandu ini.`);
              } else {
                 toast.error(`Perhatian: Sasaran atas nama ${data.nama} tercatat masih AKTIF di Posyandu lain. Mereka harus dinonaktifkan di Posyandu asalnya terlebih dahulu sebelum bisa dimutasi.`);
              }
            }
          }
        } catch (err) {
          console.error('Gagal mengecek NIK:', err);
        } finally {
          setIsCheckingNik(false);
        }
      };

      const timeoutId = setTimeout(() => {
        checkNik();
      }, 1000);

      return () => clearTimeout(timeoutId);
    }
  }, [watchNik, id, getValues]);

  // Gagal mengecek (jaringan) tidak menahan pendaftaran.
  const cariKandidatDobel = async (payload) => {
    try {
      const res = await api.get('/sasaran/check-duplikat', { params: { tipe: 'ibu_hamil', nik: payload.nik, tgl_lahir: payload.tanggal_lahir, nama: payload.nama_ibu } });
      return res.data?.data ?? [];
    } catch (err) {
      console.error('Gagal mengecek data dobel:', err);
      return [];
    }
  };

  const onSubmit = async (data, lewatiCekDobel = false) => {
    setIsSubmitting(true);
    try {
      // Cari nagari_id berdasarkan posyandu yang dipilih agar selalu sinkron
      const selectedPosyandu = posyandus.find(p => p.id === parseInt(data.posyandu_id));

      const payload = {
        ...data,
        nagari_id: selectedPosyandu ? selectedPosyandu.nagari_id : data.nagari_id,
        // Bersihkan data opsional yang bernilai string kosong
        no_kk: (!data.no_kk || data.no_kk === '') ? null : data.no_kk,
        nama_suami: (!data.nama_suami || data.nama_suami === '') ? null : data.nama_suami,
        nik_suami: (!data.nik_suami || data.nik_suami === '') ? null : data.nik_suami,
        kehamilan_ke: (!data.kehamilan_ke || data.kehamilan_ke === 0 || data.kehamilan_ke === '') ? null : Number(data.kehamilan_ke),
        jarak_tahun: (data.jarak_tahun === '' || data.jarak_tahun == null) ? null : Number(data.jarak_tahun),
        jarak_bulan: (data.jarak_bulan === '' || data.jarak_bulan == null) ? null : Number(data.jarak_bulan),
        berat_badan_sebelum_hamil: (!data.berat_badan_sebelum_hamil || data.berat_badan_sebelum_hamil === 0 || data.berat_badan_sebelum_hamil === '') ? null : Number(data.berat_badan_sebelum_hamil),
        tinggi_badan: (!data.tinggi_badan || data.tinggi_badan === 0 || data.tinggi_badan === '') ? null : Number(data.tinggi_badan),
        lila_baseline: (!data.lila_baseline || data.lila_baseline === 0 || data.lila_baseline === '') ? null : Number(data.lila_baseline),
        hpht_pendaftaran: (!data.hpht_pendaftaran || data.hpht_pendaftaran === '') ? null : data.hpht_pendaftaran,
        kepemilikan_buku_kia: (data.kepemilikan_buku_kia === '' || data.kepemilikan_buku_kia == null) ? null : Number(data.kepemilikan_buku_kia),
      };

      if (isNewPregnancy) {
        await api.post(`/sasaran/bumil/${id}/kehamilan`, payload);
        toast.success('Kehamilan baru berhasil didaftarkan.');
      } else if (id) {
        await api.put(`/sasaran/bumil/${id}`, payload);
        toast.success('Data ibu hamil berhasil diperbarui.');
      } else {
        // handleSubmit mengirim event sebagai argumen kedua: lewati hanya bila tepat `true`.
        if (lewatiCekDobel !== true) {
          const kandidat = await cariKandidatDobel(payload);
          if (kandidat.length > 0) {
            setKandidatDobel({ kandidat, payload: data });
            return;
          }
        }
        await api.post('/sasaran/bumil', payload);
        toast.success('Data ibu hamil berhasil didaftarkan.');
      }
      if (onSuccess) onSuccess();
      reset();
      onClose();
    } catch (error) {
      if (error.response?.status === 422) {
        if (error.response.data.is_soft_deleted) {
          setPendingRestoreData({
            nik: data.nik,
            posyandu_id: data.posyandu_id
          });
          setShowRestoreModal(true);
          return;
        }

        // 422 tanpa `errors` (mis. "Ibu masih memiliki kehamilan aktif") membawa alasan di `message`.
        toast.error(terapkanErrorField(error, setError)
          ? 'Terdapat data yang tidak valid, mohon periksa isian form.'
          : pesanErrorApi(error, 'Gagal menyimpan data. Periksa isian form.'));
      } else {
        toast.error(pesanErrorApi(error, 'Gagal menyimpan data. Periksa isian form.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRestoreMutasi = async () => {
    if (!pendingRestoreData) return;
    setIsSubmitting(true);
    try {
      // Isian form yang sudah diketik ikut disimpan (dulu dibuang diam-diam).
      await api.post('/sasaran/bumil/restore-mutasi', {
        ...pendingRestoreData,
        posyandu_id: getValues('posyandu_id') || pendingRestoreData.posyandu_id,
        alamat_lengkap: getValues('alamat_lengkap') || undefined,
        no_telp: getValues('no_telp') || undefined,
        // Kehamilan dari form ikut dicatat bila ibu tidak punya kehamilan aktif (dulu dibuang).
        hpht_pendaftaran: getValues('hpht_pendaftaran') || undefined,
        kehamilan_ke: getValues('kehamilan_ke') ? Number(getValues('kehamilan_ke')) : undefined,
        jarak_tahun: getValues('jarak_tahun') === '' || getValues('jarak_tahun') == null ? undefined : Number(getValues('jarak_tahun')),
        jarak_bulan: getValues('jarak_bulan') === '' || getValues('jarak_bulan') == null ? undefined : Number(getValues('jarak_bulan')),
        berat_badan_sebelum_hamil: getValues('berat_badan_sebelum_hamil') ? Number(getValues('berat_badan_sebelum_hamil')) : undefined,
        tinggi_badan: getValues('tinggi_badan') ? Number(getValues('tinggi_badan')) : undefined,
        lila_baseline: getValues('lila_baseline') ? Number(getValues('lila_baseline')) : undefined,
        kepemilikan_buku_kia: getValues('kepemilikan_buku_kia') === '' || getValues('kepemilikan_buku_kia') == null ? undefined : Number(getValues('kepemilikan_buku_kia')),
      });
      toast.success('Data pasien berhasil diaktifkan dan dipindahkan ke Posyandu Anda.');
      setShowRestoreModal(false);
      setPendingRestoreData(null);
      if (onSuccess) onSuccess();
      reset();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal melakukan pemulihan data.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const generateDummyNik = () => {
    const timestamp = new Date().getTime().toString(); // 13 digit
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0'); // 3 digit
    setValue('nik', timestamp + random, { shouldValidate: true });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[90vh] overflow-y-auto bg-slate-50 p-4 sm:p-6 rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-xl text-pink-700">
            {readOnly ? 'Identitas Ibu Hamil' : (isNewPregnancy ? 'Pendaftaran Kehamilan Baru' : (id ? 'Edit Data Ibu Hamil' : 'Pendaftaran Ibu Hamil Baru'))}
          </DialogTitle>
          <DialogDescription className="hidden md:block">
            {isNewPregnancy ? 'Masukkan data kehamilan baru untuk ibu yang sudah terdaftar.' : (id ? 'Perbarui identitas dan data ibu hamil di sini.' : 'Lengkapi formulir untuk mendaftarkan sasaran ibu hamil ke Posyandu.')}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center items-center h-40">
            <Loader2 className="h-8 w-8 animate-spin text-pink-600" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit, () => {
            toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" });
          })} className="space-y-6">
            <fieldset disabled={readOnly} className="space-y-6">

            {!isNewPregnancy && (
              <>
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <h3 className="font-semibold text-slate-800 border-b pb-2 mb-4">Identitas Ibu</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 relative">
                      <Label htmlFor="nik" className="text-slate-700">NIK Ibu<span className="text-red-500">*</span></Label>
                      <div className="relative">
                        <Input
                          id="nik"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="16 Digit NIK"
                          maxLength={16}
                          {...register('nik', { required: 'NIK wajib', minLength: 16, maxLength: 16 })}
                          className={errors.nik ? 'border-red-500' : ''}
                        />
                        {isCheckingNik && <Loader2 className="w-4 h-4 animate-spin absolute right-3 top-2.5 text-gray-400" />}
                      </div>
                      <div className="flex justify-between items-start mt-0.5">
                        <div className="flex-1">
                          {errors.nik && <p className="text-xs text-red-500">{errors.nik.message}</p>}
                        </div>
                        {!id && (
                          <button type="button" onClick={generateDummyNik} className="text-[11px] text-pink-600 hover:text-pink-700 underline focus:outline-none ml-2 shrink-0">
                            Gunakan NIK Sementara
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="no_kk" className="text-slate-700">Nomor KK</Label>
                      <Input
                        id="no_kk"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder="16 Digit No KK"
                        maxLength={16}
                        {...register('no_kk')}
                        className={errors.no_kk ? 'border-red-500' : ''}
                      />
                      {errors.no_kk && <p className="text-xs text-red-500">{errors.no_kk.message}</p>}
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="nama_ibu" className="text-slate-700">Nama Lengkap Ibu<span className="text-red-500">*</span></Label>
                      <Input
                        id="nama_ibu"
                        {...register('nama_ibu')}
                        className={errors.nama_ibu ? 'border-red-500' : ''}
                      />
                      {errors.nama_ibu && <p className="text-xs text-red-500">{errors.nama_ibu.message}</p>}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="tanggal_lahir" className="text-slate-700">Tanggal Lahir<span className="text-red-500">*</span></Label>
                      <Input
                        id="tanggal_lahir"
                        type="date"
                        max={todayLocal()}
                        {...register('tanggal_lahir')}
                        className={errors.tanggal_lahir ? 'border-red-500' : ''}
                      />
                      {errors.tanggal_lahir && <p className="text-xs text-red-500">{errors.tanggal_lahir.message}</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="no_telp" className="text-slate-700">No. HP / WA</Label>
                      <Input
                        id="no_telp"
                        {...register('no_telp')}
                        className={errors.no_telp ? 'border-red-500' : ''}
                      />
                      {errors.no_telp && <p className="text-xs text-red-500">{errors.no_telp.message}</p>}
                    </div>
                  </div>
                </div>
              </>
            )}

            {requirePregnancy && (
              <div className="bg-pink-50/50 p-5 rounded-xl border border-pink-100 shadow-sm">
                <h3 className="font-semibold text-pink-800 border-b border-pink-200 pb-2 mb-4">Data Kehamilan & Antropometri</h3>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1.5 col-span-3 sm:col-span-1">
                    <Label htmlFor="kehamilan_ke" className="text-slate-700">Hamil Ke-<span className="text-red-500">*</span></Label>
                    <Input
                      id="kehamilan_ke"
                      type="number"
                      min="1"
                      {...register('kehamilan_ke')}
                      className={errors.kehamilan_ke ? 'border-red-500' : ''}
                    />
                    {errors.kehamilan_ke && <p className="text-xs text-red-500">{errors.kehamilan_ke.message}</p>}
                  </div>
                  <div className="space-y-1.5 col-span-3 sm:col-span-1">
                    <Label htmlFor="jarak_tahun" className="text-slate-700">Jarak (Tahun)</Label>
                    <Input
                      id="jarak_tahun"
                      type="number"
                      min="0"
                      {...register('jarak_tahun')}
                      className={errors.jarak_tahun ? 'border-red-500' : ''}
                    />
                    {errors.jarak_tahun && <p className="text-xs text-red-500">{errors.jarak_tahun.message}</p>}
                  </div>
                  <div className="space-y-1.5 col-span-3 sm:col-span-1">
                    <Label htmlFor="jarak_bulan" className="text-slate-700">Jarak (Bulan)</Label>
                    <Input
                      id="jarak_bulan"
                      type="number"
                      min="0"
                      max="11"
                      {...register('jarak_bulan')}
                      className={errors.jarak_bulan ? 'border-red-500' : ''}
                    />
                    {errors.jarak_bulan && <p className="text-xs text-red-500">{errors.jarak_bulan.message}</p>}
                  </div>

                  <div className="space-y-1.5 col-span-3 sm:col-span-1">
                    <Label htmlFor="hpht_pendaftaran" className="text-slate-700">Tgl HPHT<span className="text-red-500">*</span></Label>
                    <Input
                      id="hpht_pendaftaran"
                      type="date"
                      max={todayLocal()}
                      {...register('hpht_pendaftaran')}
                      className={errors.hpht_pendaftaran ? 'border-red-500' : ''}
                    />
                    {errors.hpht_pendaftaran && <p className="text-xs text-red-500">{errors.hpht_pendaftaran.message}</p>}
                  </div>

                  <div className="space-y-1.5 col-span-3 sm:col-span-2">
                    <Label htmlFor="kepemilikan_buku_kia" className="text-slate-700">Kepemilikan Buku KIA<span className="text-red-500">*</span></Label>
                    <select
                      id="kepemilikan_buku_kia"
                      className={`flex h-10 w-full rounded-md border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 ${errors.kepemilikan_buku_kia ? 'border-red-500' : 'border-slate-300'}`}
                      {...register('kepemilikan_buku_kia')}
                    >
                      <option value="">Pilih...</option>
                      <option value="1">Ya</option>
                      <option value="2">Tidak</option>
                    </select>
                    {errors.kepemilikan_buku_kia && <p className="text-xs text-red-500">{errors.kepemilikan_buku_kia.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="berat_badan_sebelum_hamil" className="text-slate-700 text-xs">BB (kg)</Label>
                    <Input
                      id="berat_badan_sebelum_hamil"
                      type="number"
                      step="0.1"
                      {...register('berat_badan_sebelum_hamil')}
                      className={errors.berat_badan_sebelum_hamil ? 'border-red-500' : ''}
                    />
                    {errors.berat_badan_sebelum_hamil && <p className="text-xs text-red-500">{errors.berat_badan_sebelum_hamil.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tinggi_badan" className="text-slate-700 text-xs">TB (cm)</Label>
                    <Input
                      id="tinggi_badan"
                      type="number"
                      step="0.01"
                      {...register('tinggi_badan')}
                      className={errors.tinggi_badan ? 'border-red-500' : ''}
                    />
                    {errors.tinggi_badan && <p className="text-xs text-red-500">{errors.tinggi_badan.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="lila_baseline" className="text-slate-700 text-xs">LiLA (cm)</Label>
                    <Input
                      id="lila_baseline"
                      type="number"
                      step="0.1"
                      {...register('lila_baseline')}
                      className={errors.lila_baseline ? 'border-red-500' : ''}
                    />
                    {errors.lila_baseline && <p className="text-xs text-red-500">{errors.lila_baseline.message}</p>}
                  </div>
                </div>
              </div>
            )}

            {!isNewPregnancy && (
              <>
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                  <h3 className="font-semibold text-slate-800 border-b pb-2 mb-4">Rekam Medis Dasar</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="riwayat_penyakit" className="text-slate-700">Riwayat Penyakit Khusus</Label>
                      <Input
                        id="riwayat_penyakit"
                        placeholder="Asma, Jantung, TBC, dll"
                        {...register('riwayat_penyakit')}
                        className={errors.riwayat_penyakit ? 'border-red-500' : ''}
                      />
                      {errors.riwayat_penyakit && <p className="text-xs text-red-500">{errors.riwayat_penyakit.message}</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="alergi" className="text-slate-700">Riwayat Alergi Obat/Makanan</Label>
                      <Input
                        id="alergi"
                        placeholder="Penisilin, Seafood, dll"
                        {...register('alergi')}
                        className={errors.alergi ? 'border-red-500' : ''}
                      />
                      {errors.alergi && <p className="text-xs text-red-500">{errors.alergi.message}</p>}
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                  <h3 className="font-semibold text-slate-800 border-b pb-2 mb-4">Informasi Tambahan & Domisili</h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="nama_suami" className="text-slate-700">Nama Lengkap Suami</Label>
                      <Input
                        id="nama_suami"
                        {...register('nama_suami')}
                        className={errors.nama_suami ? 'border-red-500' : ''}
                      />
                      {errors.nama_suami && <p className="text-xs text-red-500">{errors.nama_suami.message}</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="nik_suami" className="text-slate-700">NIK Suami</Label>
                      <Input
                        id="nik_suami"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder="16 Digit NIK Suami"
                        maxLength={16}
                        {...register('nik_suami')}
                        className={errors.nik_suami ? 'border-red-500' : ''}
                      />
                      {errors.nik_suami && <p className="text-xs text-red-500">{errors.nik_suami.message}</p>}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="alamat_lengkap" className="text-slate-700">Alamat Lengkap<span className="text-red-500">*</span></Label>
                    <Textarea
                      id="alamat_lengkap"
                      {...register('alamat_lengkap')}
                      className={`resize-none ${errors.alamat_lengkap ? 'border-red-500' : ''}`}
                      rows={3}
                    />
                    {errors.alamat_lengkap && <p className="text-xs text-red-500">{errors.alamat_lengkap.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="posyandu_id" className="text-slate-700">Didaftarkan di Posyandu<span className="text-red-500">*</span></Label>
                    <select
                      id="posyandu_id"
                      className={`flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${errors.posyandu_id ? 'border-red-500' : 'border-slate-300'}`}
                      {...register('posyandu_id')}
                    >
                      <option value="">Pilih Posyandu...</option>
                      {filteredPosyandus?.map(p => (
                        <option key={p.id} value={p.id}>{p.nama_posyandu}</option>
                      ))}
                    </select>
                    {errors.posyandu_id && <p className="text-xs text-red-500">{errors.posyandu_id.message}</p>}
                    <input type="hidden" {...register('nagari_id')} />
                  </div>
                </div>
              </>
            )}
            </fieldset>
            <div className="mt-6 flex flex-col-reverse sm:flex-row justify-end gap-3">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={onClose}>{readOnly ? 'Tutup' : 'Batal'}</Button>
              {!readOnly && (
                <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto bg-pink-600 hover:bg-pink-700 text-white">
                  {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  {isNewPregnancy ? 'Daftar Kehamilan' : (id ? 'Simpan Perubahan' : 'Daftarkan Ibu Hamil')}
                </Button>
              )}
            </div>
          </form>
        )}
      </DialogContent>

      {/* MODAL RESTORE MUTASI */}
      <Dialog open={showRestoreModal} onOpenChange={setShowRestoreModal}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-pink-600">Pasien Pindahan Terdeteksi</DialogTitle>
            <DialogDescription>
              NIK <strong>{pendingRestoreData?.nik}</strong> sebelumnya pernah terdaftar di sistem namun berstatus Non-Aktif (Dihapus/Pindah).
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-slate-600">
              Apakah Anda ingin mengaktifkan kembali data rekam medis pasien ini dan menariknya (mutasi) ke Posyandu Anda saat ini?
            </p>
          </div>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setShowRestoreModal(false)} disabled={isSubmitting}>
              Batal
            </Button>
            <Button onClick={handleRestoreMutasi} disabled={isSubmitting} className="bg-pink-600 hover:bg-pink-700 text-white">
              {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Ya, Aktifkan & Pindahkan
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <DialogKemungkinanDobel
        open={!!kandidatDobel}
        kandidat={kandidatDobel?.kandidat}
        jenis='ibu_hamil'
        isSubmitting={isSubmitting}
        onBatal={() => setKandidatDobel(null)}
        onLanjutkan={() => { const data = kandidatDobel.payload; setKandidatDobel(null); onSubmit(data, true); }}
        onBukaDataLama={(idLama) => {
          setKandidatDobel(null);
          if (onBukaDataLama) {
            onBukaDataLama(idLama);
            toast.info('Perbarui NIK pada data lama ini lalu simpan, agar riwayatnya tetap utuh.', { duration: 8000 });
          }
        }}
      />
    </Dialog>
  );
};

export default BumilForm;
