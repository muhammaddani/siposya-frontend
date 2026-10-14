import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Save, Loader2 } from 'lucide-react';
import api from '@/lib/axios';

import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

const FormMeja4 = ({ kunjunganId, initialData, onSuccess, isReadOnly }) => {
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

  const { register, handleSubmit, setError } = useForm({
    defaultValues: {
      vit_a: initialData?.vit_a || false,
      imunisasi: initialData?.imunisasi || false,
      detail_imunisasi: initialData?.detail_imunisasi || '',
      checklist_perkembangan_lengkap: initialData?.checklist_perkembangan_lengkap || false,
      obat_cacing: initialData?.obat_cacing || false,
      rujuk: initialData?.rujuk || false,
      catatan_kesehatan: initialData?.catatan_kesehatan || '',
    }
  });

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      await api.put(`/kunjungan/balita/${kunjunganId}/tindakan`, data);
      toast.success('Tindakan medis tersimpan.');
      onSuccess();
    } catch (error) {
      if (error.response?.status === 422 && error.response?.data?.errors) {
        const backendErrors = error.response.data.errors;
        for (const key in backendErrors) {
          setError(key, { type: 'server', message: backendErrors[key][0] });
        }
        toast.error('Terdapat isian yang tidak valid, mohon periksa form.');
      } else {
        toast.error(error.response?.data?.message || 'Gagal menyimpan.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };



  return (
    <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-5 py-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="flex items-center space-x-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <input type="checkbox" disabled={isReadOnly || umurBulan < 6} {...register('vit_a')} className="rounded text-red-600 focus:ring-red-500 h-4 w-4" />
            <span className="text-sm font-medium">Vitamin A</span>
          </label>
          {umurBulan < 6 && <span className="text-xs font-medium text-rose-500 block">(Hanya untuk usia ≥6 bulan)</span>}
        </div>

        <div className="space-y-1.5">
          <label className="flex items-center space-x-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <input type="checkbox" disabled={isReadOnly || umurBulan < 13} {...register('obat_cacing')} className="rounded text-red-600 focus:ring-red-500 h-4 w-4" />
            <span className="text-sm font-medium">Obat Cacing</span>
          </label>
          {umurBulan < 13 && <span className="text-xs font-medium text-rose-500 block">(Hanya untuk usia ≥13 bulan)</span>}
        </div>

        <label className="flex items-center space-x-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
          <input type="checkbox" disabled={isReadOnly} {...register('imunisasi')} className="rounded text-red-600 focus:ring-red-500 h-4 w-4" />
          <span className="text-sm font-medium">Imunisasi</span>
        </label>

        <label className="flex items-center space-x-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
          <input type="checkbox" disabled={isReadOnly} {...register('checklist_perkembangan_lengkap')} className="rounded text-red-600 focus:ring-red-500 h-4 w-4" />
          <span className="text-sm font-medium">Checklist Perkembangan Lengkap</span>
        </label>

        <div className="sm:col-span-2">
          <Label>Detail Imunisasi (Jika Ya)</Label>
          <Input type="text" disabled={isReadOnly} {...register('detail_imunisasi')} placeholder="Contoh: DPT, Polio" className="mt-1" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Catatan Kesehatan (Jika Sakit)</Label>
        <Textarea disabled={isReadOnly} {...register('catatan_kesehatan')} rows={2} placeholder="Sakit demam, diare..." className="mt-1" />
      </div>

      <div className="grid grid-cols-1 gap-3">
        <label className="flex items-center space-x-2 bg-amber-50 p-3 rounded-lg border border-amber-200">
          <input type="checkbox" disabled={isReadOnly} {...register('rujuk')} className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4" />
          <span className="text-sm font-medium">Rujuk (Pustu / Puskesmas / RS)</span>
        </label>
      </div>

      {!isReadOnly && (
        <Button type="submit" disabled={isSubmitting} className="w-full bg-red-600 hover:bg-red-700 text-white">
          {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Simpan Tindakan
        </Button>
      )}
    </form>
  );
};

export default FormMeja4;
