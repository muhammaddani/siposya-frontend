import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Save, Loader2 } from 'lucide-react';
import api from '@/lib/axios';

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const FormMeja2 = ({ kunjunganId, initialData, onSuccess, isReadOnly }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const calculateUmurBulan = (tglLahir, tglKunjungan) => {
    if (!tglLahir) return 0;
    const birthDate = new Date(tglLahir);
    const visitDate = tglKunjungan ? new Date(tglKunjungan) : new Date();
    let months = (visitDate.getFullYear() - birthDate.getFullYear()) * 12;
    months -= birthDate.getMonth();
    months += visitDate.getMonth();
    if (visitDate.getDate() < birthDate.getDate()) {
      months--;
    }
    return months < 0 ? 0 : months;
  };
  const umurBulan = calculateUmurBulan(initialData?.balita?.tgl_lahir, initialData?.tgl_kunjungan);

  const { register, handleSubmit, setError, formState: { errors } } = useForm({
    defaultValues: {
      berat: initialData?.berat || '',
      tinggi: initialData?.tinggi || '',
      lila: initialData?.lila || '',
      lingkar_kepala: initialData?.lingkar_kepala || '',
      cara_ukur: initialData?.cara_ukur || '',
      pitting_edema: initialData?.pitting_edema ?? '',
    }
  });

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    const payload = {
      ...data,
      pitting_edema: data.pitting_edema === '' ? null : Number(data.pitting_edema),
    };
    try {
      await api.put(`/kunjungan/balita/${kunjunganId}/ukur`, payload);
      toast.success('Pengukuran berhasil disimpan!');
      onSuccess();
    } catch (error) {
      if (error.response?.status === 422 && error.response?.data?.errors) {
        const backendErrors = error.response.data.errors;
        for (const key in backendErrors) {
          setError(key, { type: 'server', message: backendErrors[key][0] });
        }
        toast.error('Terdapat isian yang tidak valid, mohon periksa form.');
      } else {
        toast.error(error.response?.data?.message || 'Gagal menyimpan pengukuran.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-4 py-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label>Berat (KG)<span className="text-red-500">*</span></Label>
          <Input type="number" step="0.1" disabled={isReadOnly} {...register('berat', { required: true })} className={errors.berat ? 'border-red-500' : ''} />
          {errors.berat && <span className="text-xs font-medium text-red-500">{errors.berat.message || "Wajib diisi"}</span>}
        </div>
        <div className="space-y-1.5">
          <Label>Tinggi (CM)<span className="text-red-500">*</span></Label>
          <Input type="number" step="0.1" disabled={isReadOnly} {...register('tinggi', { required: true })} className={errors.tinggi ? 'border-red-500' : ''} />
          {errors.tinggi && <span className="text-xs font-medium text-red-500">{errors.tinggi.message || "Wajib diisi"}</span>}
        </div>
        <div className="space-y-1.5">
          <Label>Cara Ukur TB<span className="text-red-500">*</span></Label>
          <select disabled={isReadOnly} {...register('cara_ukur', { required: 'Pilih cara ukur' })} className={`flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${errors.cara_ukur ? 'border-red-500' : 'border-slate-300'}`}>
            <option value="">Pilih...</option>
            <option value="berdiri">Berdiri</option>
            <option value="terlentang">Terlentang</option>
          </select>
          {errors.cara_ukur && <span className="text-xs font-medium text-red-500">{errors.cara_ukur.message}</span>}
        </div>
        <div className="space-y-1.5">
          <Label>LiLA (CM)</Label>
          <Input
            id="lila"
            type="number"
            step="0.1"
            disabled={isReadOnly || umurBulan < 6}
            {...register('lila')}
            className={errors.lila ? 'border-red-500' : ''}
          />
          {umurBulan < 6 && <span className="text-xs font-medium text-rose-500">(Hanya untuk usia ≥6 bulan)</span>}
          {errors.lila && <span className="text-xs font-medium text-red-500">{errors.lila.message}</span>}
        </div>
        <div className="space-y-1.5">
          <Label>Lingkar Kepala (CM)</Label>
          <Input type="number" step="0.1" disabled={isReadOnly} {...register('lingkar_kepala')} className={errors.lingkar_kepala ? 'border-red-500' : ''} />
          {errors.lingkar_kepala && <span className="text-xs font-medium text-red-500">{errors.lingkar_kepala.message}</span>}
        </div>
        <div className="space-y-1.5">
          <Label>Pitting Edema</Label>
          <select disabled={isReadOnly} {...register('pitting_edema')} className={`flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${errors.pitting_edema ? 'border-red-500' : 'border-slate-300'}`}>
            <option value="">Pilih...</option>
            <option value="1">Ada (derajat +1)</option>
            <option value="2">Ada (derajat +2)</option>
            <option value="3">Ada (derajat +3)</option>
            <option value="4">Tidak</option>
          </select>
          {errors.pitting_edema && <span className="text-xs font-medium text-red-500">{errors.pitting_edema.message}</span>}
        </div>
      </div>

      {initialData?.z_score_bb_u !== null && initialData?.z_score_bb_u !== undefined && (
        <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
          <h4 className="text-sm font-bold text-slate-800">Hasil Kalkulasi Status Gizi (WHO):</h4>
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-white p-2 rounded-md border border-slate-100 shadow-sm flex flex-col items-center text-center gap-0.5">
              <span className="text-[10px] sm:text-xs text-slate-500 font-medium">BB/U</span>
              <span className="text-sm font-bold text-slate-700">{initialData.z_score_bb_u}</span>
              <span className={`font-semibold text-[10px] sm:text-[11px] leading-tight ${initialData.z_score_bb_u < -2 ? 'text-red-600' : 'text-emerald-600'}`}>
                {initialData.status_gizi_bb_u}
              </span>
            </div>
            <div className="bg-white p-2 rounded-md border border-slate-100 shadow-sm flex flex-col items-center text-center gap-0.5">
              <span className="text-[10px] sm:text-xs text-slate-500 font-medium">TB/U</span>
              <span className="text-sm font-bold text-slate-700">{initialData.z_score_tb_u}</span>
              <span className={`font-semibold text-[10px] sm:text-[11px] leading-tight ${initialData.z_score_tb_u < -2 ? 'text-red-600' : 'text-emerald-600'}`}>
                {initialData.status_gizi_tb_u}
              </span>
            </div>
            <div className="bg-white p-2 rounded-md border border-slate-100 shadow-sm flex flex-col items-center text-center gap-0.5">
              <span className="text-[10px] sm:text-xs text-slate-500 font-medium">BB/TB</span>
              <span className="text-sm font-bold text-slate-700">{initialData.z_score_bb_tb}</span>
              <span className={`font-semibold text-[10px] sm:text-[11px] leading-tight ${initialData.z_score_bb_tb < -2 ? 'text-red-600' : 'text-emerald-600'}`}>
                {initialData.status_gizi_bb_tb}
              </span>
            </div>
          </div>
        </div>
      )}

      {!isReadOnly && (
        <Button type="submit" disabled={isSubmitting} className="w-full bg-teal-600 hover:bg-teal-700">
          {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Simpan Pengukuran
        </Button>
      )}
    </form>
  );
};

export default FormMeja2;
