import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Save, Loader2 } from 'lucide-react';
import api from '@/lib/axios';

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const FormMeja4 = ({ kunjunganId, initialData, onSuccess, isReadOnly }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, setError, formState: { errors } } = useForm({
    defaultValues: {
      tekanan_darah: initialData?.tekanan_darah || '',
      ttd_diterima: initialData?.ttd_diterima || 0,
      rujuk: initialData?.rujuk || false,
    }
  });

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      await api.put(`/kunjungan/bumil/${kunjunganId}/tindakan`, data);
      toast.success('Pemeriksaan ANC tersimpan.');
      onSuccess();
    } catch (error) {
      if (error.response?.status === 422 && error.response?.data?.errors) {
        const backendErrors = error.response.data.errors;
        for (const key in backendErrors) {
          setError(key, { type: 'server', message: backendErrors[key][0] });
        }
        toast.error('Terdapat isian yang tidak valid, mohon periksa form.');
      } else {
        toast.error(error.response?.data?.message || 'Gagal menyimpan data ANC.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };





  return (
    <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-5 py-4">
      {/* Pemeriksaan Fisik */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Tekanan Darah<span className="text-red-500">*</span></Label>
            <Input 
              type="text" 
              placeholder="Contoh: 120/80" 
              disabled={isReadOnly} 
              {...register('tekanan_darah', { required: "Wajib diisi", pattern: { value: /^\d{2,3}\/\d{2,3}$/, message: 'Format sistolik/diastolik, misal 120/80' } })} 
              className={errors.tekanan_darah ? 'border-red-500' : ''} 
            />
            {errors.tekanan_darah && <span className="text-xs font-medium text-red-500">{errors.tekanan_darah.message}</span>}
          </div>
          <div className="space-y-1.5">
            <Label>Keping TTD Diberikan<span className="text-red-500">*</span></Label>
            <Input type="number" min="0" max="90" disabled={isReadOnly} {...register('ttd_diterima', { required: true, valueAsNumber: true })} />
          </div>

          <div className="space-y-1.5 sm:col-span-2 pt-2 border-t border-slate-100 mt-2">
            <label className="flex items-center space-x-2 bg-amber-50 p-3 rounded-lg border border-amber-200">
              <input type="checkbox" disabled={isReadOnly} {...register('rujuk')} className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4" />
              <span className="text-sm font-medium">Rujuk (Pustu / Puskesmas / RS)</span>
            </label>
          </div>
        </div>
      </div>
      
      {!isReadOnly && (
        <Button type="submit" disabled={isSubmitting} className="w-full bg-teal-600 hover:bg-teal-700 text-white">
          {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Simpan Pemeriksaan ANC
        </Button>
      )}
    </form>
  );
};

export default FormMeja4;
