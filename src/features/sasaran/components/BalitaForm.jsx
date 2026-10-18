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
import { todayLocal, hitungUsiaKehamilan, pesanErrorApi, terapkanErrorField } from '@/lib/utils';

const balitaSchema = z.object({
  nik: z.string().length(16, 'NIK harus tepat 16 digit angka').regex(/^\d+$/, 'NIK hanya boleh berisi angka'),
  nomor_kk: z.string().length(16, 'No KK harus tepat 16 digit').regex(/^\d+$/, 'No KK hanya boleh berisi angka').nullish().or(z.literal('')),
  nama_anak: z.string().min(2, 'Nama minimal 2 karakter').max(100, 'Nama maksimal 100 karakter'),
  jenis_kelamin: z.string().min(1, 'Pilih jenis kelamin').refine(val => val === 'L' || val === 'P', { message: 'Pilih jenis kelamin' }),
  tgl_lahir: z.string().min(1, 'Tanggal lahir wajib diisi'),
  anak_ke: z.coerce.number().min(1, 'Anak ke- minimal 1'),
  usia_hamil: z.coerce.number().min(20, 'Usia hamil minimal 20 minggu').max(45, 'Usia hamil maksimal 45 minggu'),
  // Wajib: berat lahir syarat impor Format Identitas e-PPGBM, sekaligus titik umur 0 di grafik pertumbuhan.
  berat_lahir: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    z.coerce.number({ error: 'Berat lahir wajib diisi' }).min(0.5, 'Berat lahir tidak valid').max(10, 'Berat lahir tidak valid'),
  ),
  panjang_lahir: z.union([z.literal(''), z.coerce.number().min(20, 'Panjang lahir tidak valid').max(80, 'Panjang lahir tidak valid')]).nullish(),
  lingkar_kepala_lahir: z.union([z.literal(''), z.coerce.number()]).nullish(),
  punya_buku_kia: z.boolean().default(false),
  kia_bayi_kecil: z.boolean().default(false),
  imd: z.boolean().default(false),
  nama_ortu: z.string().min(2, 'Nama orang tua wajib diisi'),
  nik_ortu: z.string().length(16, 'NIK Ortu harus 16 digit').regex(/^\d+$/, 'Hanya angka'),
  hp_ortu: z.string().max(20, 'Nomor HP maksimal 20 digit').nullish().or(z.literal('')),
  alamat_lengkap: z.string().min(5, 'Alamat wajib diisi'),
  posyandu_id: z.coerce.number().min(1, 'Pilih Posyandu'),
  nagari_id: z.coerce.number().nullish(),
});

const BalitaForm = ({ isOpen, onClose, onSuccess, id = null, readOnly = false, onBukaDataLama }) => {
  const { user } = useAuth();
  const { data: posyandus = [] } = usePosyandu();

  // Filter posyandu sesuai role user
  const globalRoles = ['admin', 'kepala_puskesmas', 'koordinator_imunisasi', 'koordinator_gizi', 'nakes', 'petugas_gizi'];
  const filteredPosyandus = user && globalRoles.includes(user.role) ? posyandus : (user?.posyandus || []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  // State for Restore Mutasi
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [pendingRestoreData, setPendingRestoreData] = useState(null);
  // Kemungkinan data dobel (identitas sama, NIK berbeda) sebelum pendaftaran baru.
  const [kandidatDobel, setKandidatDobel] = useState(null); // { kandidat, payload }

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
    resolver: zodResolver(balitaSchema),
    defaultValues: {
      punya_buku_kia: false,
      kia_bayi_kecil: false,
      imd: false,
    }
  });

  const fetchBalita = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await api.get(`/sasaran/balita/${id}`);
      const data = response.data.data;
      data.punya_buku_kia = Boolean(data.punya_buku_kia);
      data.kia_bayi_kecil = Boolean(data.kia_bayi_kecil);
      data.imd = Boolean(data.imd);
      reset(data);
    } catch (error) {
      console.error(error);
      toast.error('Gagal memuat data balita.');
      onClose();
    } finally {
      setIsLoading(false);
    }
  }, [id, reset, onClose]);

  useEffect(() => {
    if (isOpen && id) {
      fetchBalita();
    } else if (isOpen && !id) {
      reset({
        punya_buku_kia: false,
        kia_bayi_kecil: false,
        imd: false,
        posyandu_id: user?.posyandus?.[0]?.id || '',
        nagari_id: user?.posyandus?.[0]?.nagari_id || ''
      });
    }
  }, [isOpen, id, fetchBalita, reset, user]);

  const watchNik = useWatch({ control, name: 'nik' });
  const [isCheckingNik, setIsCheckingNik] = useState(false);

  useEffect(() => {
    // Hanya lakukan pengecekan jika form dalam mode Tambah (id kosong) dan NIK pas 16 digit angka
    if (!id && watchNik && watchNik.length === 16 && /^\d+$/.test(watchNik)) {
      const checkNik = async () => {
        setIsCheckingNik(true);
        try {
          const response = await api.get(`/sasaran/check-nik/${watchNik}`);
          const data = response.data?.data;
          
          if (data?.is_exists && data.tipe_sasaran !== 'balita') {
            // NIK milik sasaran jenis lain (mis. NIK ibu diketik di kolom NIK anak): bukan alur mutasi.
            toast.warning(`NIK ini tercatat sebagai NIK ibu hamil (${data.nama}). Pastikan NIK yang diisi benar.`);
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
      const res = await api.get('/sasaran/check-duplikat', { params: { tipe: 'balita', nik: payload.nik, tgl_lahir: payload.tgl_lahir, nik_ortu: payload.nik_ortu } });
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

      // Pastikan konversi tipe data yang benar sebelum dikirim
      const payload = {
        ...data,
        punya_buku_kia: Boolean(data.punya_buku_kia),
        kia_bayi_kecil: Boolean(data.kia_bayi_kecil),
        imd: Boolean(data.imd),
        nagari_id: selectedPosyandu ? selectedPosyandu.nagari_id : data.nagari_id,
        // Ubah string kosong menjadi null agar lolos validasi backend
        nomor_kk: (!data.nomor_kk || data.nomor_kk === '') ? null : data.nomor_kk,
        lingkar_kepala_lahir: (!data.lingkar_kepala_lahir || data.lingkar_kepala_lahir === '' || data.lingkar_kepala_lahir === 0) ? null : Number(data.lingkar_kepala_lahir),
      };

      if (id) {
        await api.put(`/sasaran/balita/${id}`, payload);
        toast.success('Data balita berhasil diperbarui.');
      } else {
        // handleSubmit mengirim event sebagai argumen kedua: lewati hanya bila tepat `true`.
        if (lewatiCekDobel !== true) {
          const kandidat = await cariKandidatDobel(payload);
          if (kandidat.length > 0) {
            setKandidatDobel({ kandidat, payload: data });
            return;
          }
        }
        await api.post('/sasaran/balita', payload);
        toast.success('Data balita berhasil didaftarkan.');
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
      await api.post('/sasaran/balita/restore-mutasi', {
        ...pendingRestoreData,
        posyandu_id: getValues('posyandu_id') || pendingRestoreData.posyandu_id,
        alamat_lengkap: getValues('alamat_lengkap') || undefined,
        hp_ortu: getValues('hp_ortu') || undefined,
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

  const [isCalculatingUsia, setIsCalculatingUsia] = useState(false);

  const calculateUsiaHamil = async () => {
    const nikOrtu = getValues('nik_ortu');
    const tglLahir = getValues('tgl_lahir');

    if (!nikOrtu || nikOrtu.length !== 16) {
      toast.error('Silakan isi NIK Ortu dengan lengkap (16 digit) terlebih dahulu.');
      return;
    }
    if (!tglLahir) {
      toast.error('Silakan isi Tanggal Lahir anak terlebih dahulu.');
      return;
    }

    try {
      setIsCalculatingUsia(true);
      // Panggil API ibu hamil untuk mengambil HPHT (menggunakan search karena endpoint /sasaran/bumil/{id} sekarang wajib id)
      const response = await api.get(`/sasaran/bumil`, { params: { search: nikOrtu } });
      const listBumil = response.data?.data?.data || [];
      const matchedBumils = listBumil.filter(b => b.nik === nikOrtu || b.nik_suami === nikOrtu);

      if (matchedBumils.length === 0) {
        toast.error('Data Ibu Hamil dengan NIK tersebut tidak ditemukan di sistem.');
        return;
      }

      if (matchedBumils.length > 1) {
        toast.warning('Perhatian: Ditemukan lebih dari 1 data Ibu Hamil yang terkait dengan NIK Suami ini. Silakan masukkan NIK Ibu untuk memastikan data yang tepat.');
        return;
      }

      const bumilData = matchedBumils[0];

      // Kehamilan yang melahirkan anak ini: yang masih aktif, atau yang sudah ditutup sebagai
      // persalinan (petugas sering mencatat persalinan dulu, baru mendaftarkan bayinya).
      const terbaru = bumilData.kehamilan_terbaru;
      const kehamilan = bumilData.kehamilan_aktif ?? (terbaru?.status === 'selesai' ? terbaru : null);
      const hphtValue = kehamilan?.hpht || bumilData.hpht_pendaftaran;

      if (!hphtValue) {
        toast.info('Data Ibu Hamil ditemukan, namun tidak ada kehamilan aktif atau persalinan tercatat yang memiliki HPHT.');
        return;
      }
      // Usia kehamilan saat lahir: HPHT s.d. tanggal lahir, minggu dibulatkan ke bawah.
      const usia = hitungUsiaKehamilan(hphtValue, tglLahir);

      if (!usia) {
        toast.error('Tanggal lahir anak tidak boleh lebih awal dari tanggal HPHT Ibu.');
        return;
      }

      const weeks = usia.minggu;

      if (weeks < 20 || weeks > 45) {
        toast.warning(`Hasil hitung (${weeks} minggu) berada di luar batas normal (20-45). Silakan periksa kembali.`);
      }

      setValue('usia_hamil', weeks, { shouldValidate: true });
      
      const currentNamaOrtu = getValues('nama_ortu');
      if (!currentNamaOrtu || currentNamaOrtu.trim() === '') {
        const isMother = bumilData.nik === nikOrtu;
        const namaToFill = isMother ? bumilData.nama_ibu : (bumilData.nama_suami || bumilData.nama_ibu);
        setValue('nama_ortu', namaToFill, { shouldValidate: true });
        toast.success(`Berhasil menghitung! Nama orang tua & usia hamil terisi otomatis.`);
      } else {
        toast.success(`Berhasil! Usia hamil otomatis dihitung: ${weeks} minggu.`);
      }
    } catch (err) {
      console.error(err);
      toast.error('Gagal mengambil data HPHT Ibu Hamil.');
    } finally {
      setIsCalculatingUsia(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[90vh] overflow-y-auto bg-slate-50 p-4 sm:p-6 rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-2xl text-teal-800">
            {readOnly ? 'Identitas Balita' : (id ? 'Edit Data Balita' : 'Pendaftaran Balita Baru')}
          </DialogTitle>
          <DialogDescription className="hidden md:block">
            {id ? 'Perbarui identitas dan data lahir balita di sini.' : 'Lengkapi formulir untuk mendaftarkan sasaran balita ke Posyandu.'}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center items-center h-40">
            <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-6">
            <fieldset disabled={readOnly} className="space-y-6">

            {/* Bagian Identitas Anak */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-semibold text-slate-800 border-b pb-2 mb-4">Identitas Anak</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 relative">
                  <Label htmlFor="nik" className="text-slate-700">NIK Balita<span className="text-red-500">*</span></Label>
                  <div className="relative">
                    <Input
                      id="nik"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="16 Digit NIK"
                      maxLength={16}
                      {...register('nik', { required: 'NIK wajib diisi', minLength: 16, maxLength: 16 })}
                      className={errors.nik ? 'border-red-500' : ''}
                    />
                    {isCheckingNik && <Loader2 className="w-4 h-4 animate-spin absolute right-3 top-2.5 text-gray-400" />}
                  </div>
                  <div className="flex justify-between items-start mt-0.5">
                    <div className="flex-1">
                      {errors.nik && <p className="text-xs text-red-500">{errors.nik.message}</p>}
                    </div>
                    {!id && (
                      <button type="button" onClick={generateDummyNik} className="text-[11px] text-teal-600 hover:text-teal-700 underline focus:outline-none ml-2 shrink-0">
                        Gunakan NIK Sementara
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nomor_kk" className="text-slate-700">Nomor KK</Label>
                  <Input
                    id="nomor_kk"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    placeholder="16 Digit No KK"
                    maxLength={16}
                    {...register('nomor_kk')}
                    className={errors.nomor_kk ? 'border-red-500' : ''}
                  />
                  {errors.nomor_kk && <p className="text-xs text-red-500">{errors.nomor_kk.message}</p>}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="nama_anak" className="text-slate-700">Nama Lengkap Anak<span className="text-red-500">*</span></Label>
                  <Input
                    id="nama_anak"
                    placeholder="Nama sesuai Akta Lahir"
                    {...register('nama_anak')}
                    className={errors.nama_anak ? 'border-red-500' : ''}
                  />
                  {errors.nama_anak && <p className="text-xs text-red-500">{errors.nama_anak.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="jenis_kelamin" className="text-slate-700">Jenis Kelamin<span className="text-red-500">*</span></Label>
                  <select
                    id="jenis_kelamin"
                    className={`flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${errors.jenis_kelamin ? 'border-red-500' : 'border-slate-300'}`}
                    {...register('jenis_kelamin')}
                  >
                    <option value="">Pilih...</option>
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                  {errors.jenis_kelamin && <p className="text-xs text-red-500">{errors.jenis_kelamin.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tgl_lahir" className="text-slate-700">Tanggal Lahir<span className="text-red-500">*</span></Label>
                  <Input
                    id="tgl_lahir"
                    type="date"
                    max={todayLocal()}
                    {...register('tgl_lahir')}
                    className={errors.tgl_lahir ? 'border-red-500' : ''}
                  />
                  {errors.tgl_lahir && <p className="text-xs text-red-500">{errors.tgl_lahir.message}</p>}
                </div>
              </div>
            </div>

            {/* Bagian Riwayat Kelahiran & Orang Tua */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-semibold text-slate-800 border-b pb-2 mb-4">Orang Tua & Riwayat Kehamilan</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="nama_ortu" className="text-slate-700">Nama Orang Tua (Ibu/Ayah)<span className="text-red-500">*</span></Label>
                  <Input
                    id="nama_ortu"
                    {...register('nama_ortu')}
                    className={errors.nama_ortu ? 'border-red-500' : ''}
                  />
                  {errors.nama_ortu && <p className="text-xs text-red-500">{errors.nama_ortu.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nik_ortu" className="text-slate-700">NIK Orang Tua<span className="text-red-500">*</span></Label>
                  <Input
                    id="nik_ortu"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={16}
                    {...register('nik_ortu')}
                    className={errors.nik_ortu ? 'border-red-500' : ''}
                  />
                  {errors.nik_ortu && <p className="text-xs text-red-500">{errors.nik_ortu.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="anak_ke" className="text-slate-700">Anak Ke-<span className="text-red-500">*</span></Label>
                  <Input
                    id="anak_ke"
                    type="number"
                    min="1"
                    {...register('anak_ke')}
                    className={errors.anak_ke ? 'border-red-500' : ''}
                  />
                  {errors.anak_ke && <p className="text-xs text-red-500">{errors.anak_ke.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="usia_hamil" className="text-slate-700">Usia Kandungan (Minggu)<span className="text-red-500">*</span></Label>
                  <Input
                    id="usia_hamil"
                    type="number"
                    {...register('usia_hamil')}
                    className={errors.usia_hamil ? 'border-red-500' : ''}
                  />
                  <div className="flex justify-between items-start mt-0.5">
                    <div className="flex-1">
                      {errors.usia_hamil && <p className="text-xs text-red-500">{errors.usia_hamil.message}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={calculateUsiaHamil}
                      disabled={isCalculatingUsia}
                      className="text-[11px] text-teal-600 hover:text-teal-700 underline focus:outline-none ml-2 shrink-0"
                    >
                      {isCalculatingUsia ? 'Menghitung...' : 'Hitung Otomatis'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="berat_lahir" className="text-slate-700 text-xs sm:text-sm">Berat (kg)<span className="text-red-500">*</span></Label>
                  <Input
                    id="berat_lahir"
                    type="number"
                    step="0.1"
                    {...register('berat_lahir')}
                    className={errors.berat_lahir ? 'border-red-500' : ''}
                  />
                  {errors.berat_lahir && <p className="text-xs text-red-500">{errors.berat_lahir.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="panjang_lahir" className="text-slate-700 text-xs sm:text-sm">Panjang (cm)</Label>
                  <Input
                    id="panjang_lahir"
                    type="number"
                    step="0.1"
                    {...register('panjang_lahir')}
                    className={errors.panjang_lahir ? 'border-red-500' : ''}
                  />
                  {errors.panjang_lahir && <p className="text-xs text-red-500">{errors.panjang_lahir.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lingkar_kepala_lahir" className="text-slate-700 text-xs sm:text-sm">Lingkar (cm)</Label>
                  <Input
                    id="lingkar_kepala_lahir"
                    type="number"
                    step="0.1"
                    {...register('lingkar_kepala_lahir')}
                    className={errors.lingkar_kepala_lahir ? 'border-red-500' : ''}
                  />
                  {errors.lingkar_kepala_lahir && <p className="text-xs text-red-500">{errors.lingkar_kepala_lahir.message}</p>}
                </div>
              </div>

              {/* Status Checklist KIA & IMD */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <label className="flex items-center space-x-2 bg-slate-50 p-2 rounded border">
                  <input type="checkbox" {...register('punya_buku_kia')} className="rounded text-teal-600 focus:ring-teal-500" />
                  <span className="text-sm">Punya Buku KIA</span>
                </label>
                <label className="flex items-center space-x-2 bg-slate-50 p-2 rounded border">
                  <input type="checkbox" {...register('kia_bayi_kecil')} className="rounded text-teal-600 focus:ring-teal-500" />
                  <span className="text-sm">KIA Bayi Kecil</span>
                </label>
                <label className="flex items-center space-x-2 bg-slate-50 p-2 rounded border">
                  <input type="checkbox" {...register('imd')} className="rounded text-teal-600 focus:ring-teal-500" />
                  <span className="text-sm">Melakukan IMD</span>
                </label>
              </div>
            </div>

            {/* Bagian Kontak & Posyandu */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-semibold text-slate-800 border-b pb-2 mb-4">Kontak & Domisili</h3>

              <div className="space-y-1.5">
                <Label htmlFor="hp_ortu" className="text-slate-700">Nomor HP / WhatsApp Orang Tua</Label>
                <Input
                  id="hp_ortu"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={20}
                  placeholder="0812xxxxxxxx"
                  {...register('hp_ortu')}
                  className={errors.hp_ortu ? 'border-red-500' : ''}
                />
                {errors.hp_ortu && <p className="text-xs text-red-500">{errors.hp_ortu.message}</p>}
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
                {/* Auto set nagari_id secara rahasia, anggap sama dengan posyandu pertama */}
                <input type="hidden" {...register('nagari_id')} />
              </div>
            </div>
            </fieldset>

            <div className="mt-6 flex flex-col-reverse sm:flex-row justify-end gap-3">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={onClose}>{readOnly ? 'Tutup' : 'Batal'}</Button>
              {!readOnly && (
                <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700">
                  {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                  {id ? 'Simpan Perubahan' : 'Daftarkan Balita'}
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
            <DialogTitle className="text-amber-600">Pasien Pindahan Terdeteksi</DialogTitle>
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
            <Button onClick={handleRestoreMutasi} disabled={isSubmitting} className="bg-amber-600 hover:bg-amber-700 text-white">
              {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Ya, Aktifkan & Pindahkan
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <DialogKemungkinanDobel
        open={!!kandidatDobel}
        kandidat={kandidatDobel?.kandidat}
        jenis='balita'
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

export default BalitaForm;
