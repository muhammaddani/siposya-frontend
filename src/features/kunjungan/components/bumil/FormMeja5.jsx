import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { CheckCircle, Loader2 } from 'lucide-react';
import api from '@/lib/axios';

import { Button } from "@/components/ui/button";

const FormMeja5 = ({ kunjunganId, initialData, onSuccess, isReadOnly }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { register, handleSubmit, setError } = useForm({
    defaultValues: {
      edukasi: initialData?.edukasi || false,
      mt_bumil_kek: initialData?.mt_bumil_kek || false,
      mengikuti_kelas_ibu_hamil: initialData?.mengikuti_kelas_ibu_hamil || false,
      mbg: initialData?.mbg || false,
    }
  });

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      await api.put(`/kunjungan/bumil/${kunjunganId}/edukasi`, data);
      toast.success('Penyuluhan selesai. ANC tuntas!');
      onSuccess();
    } catch (error) {
      if (error.response?.status === 422 && error.response?.data?.errors) {
        const backendErrors = error.response.data.errors;
        for (const key in backendErrors) {
          setError(key, { type: 'server', message: backendErrors[key][0] });
        }
        toast.error('Terdapat isian yang tidak valid, mohon periksa form.');
      } else {
        toast.error(error.response?.data?.message || 'Gagal menyimpan edukasi.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };



  const lilaValue = parseFloat(initialData?.lila) || 0;
  const isKek = lilaValue > 0 && lilaValue < 23.5;

  return (
    <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-5 py-4">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3">
          <label className="flex items-center space-x-2 bg-emerald-50 p-3 rounded-lg border border-emerald-200">
            <input type="checkbox" disabled={isReadOnly} {...register('edukasi')} className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4" />
            <span className="text-sm font-medium">Edukasi / Konseling</span>
          </label>
          <label className="flex items-center space-x-2 bg-emerald-50 p-3 rounded-lg border border-emerald-200">
            <input type="checkbox" disabled={isReadOnly} {...register('mengikuti_kelas_ibu_hamil')} className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4" />
            <span className="text-sm font-medium">Mengikuti Kelas Ibu Hamil</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 mt-4">
          <label className={`flex items-center space-x-2 p-3 rounded-lg border ${isKek ? 'bg-purple-50 border-purple-200' : 'bg-slate-50 border-slate-200 opacity-60'}`}>
            <input type="checkbox" disabled={isReadOnly || !isKek} {...register('mt_bumil_kek')} className="rounded text-purple-600 focus:ring-purple-500 h-4 w-4" />
            <div className="flex flex-col">
              <span className="text-sm font-medium">Makanan Tambahan (KEK)</span>
              {!isKek && <span className="text-xs text-slate-500 mt-0.5">Hanya untuk Bumil dengan LILA &lt; 23.5 cm (LILA saat ini: {initialData?.lila || '-'})</span>}
              {isKek && <span className="text-xs text-purple-600 mt-0.5">Bumil KEK (LILA: {initialData?.lila} cm)</span>}
            </div>
          </label>
          <label className="flex items-center space-x-2 bg-blue-50 p-3 rounded-lg border border-blue-200">
            <input type="checkbox" disabled={isReadOnly} {...register('mbg')} className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4" />
            <span className="text-sm font-medium">MBG</span>
          </label>
        </div>
      </div>

      {!isReadOnly && (
        <Button type="submit" disabled={isSubmitting} className="w-full bg-purple-600 hover:bg-purple-700 text-white">
          {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
          Tutup Kunjungan (Selesai)
        </Button>
      )}
    </form>
  );
};

export default FormMeja5;
