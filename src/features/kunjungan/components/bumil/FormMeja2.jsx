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
  const { register, handleSubmit, setError, formState: { errors } } = useForm({
    defaultValues: {
      berat: initialData?.berat || '',
      tinggi: initialData?.tinggi || initialData?.ibu_hamil?.tinggi_badan || '',
      lila: initialData?.lila || '',
    }
  });

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      await api.put(`/kunjungan/bumil/${kunjunganId}/ukur`, data);
      toast.success('Pengukuran Bumil berhasil disimpan!');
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
          <Label>Berat Badan (KG)<span className="text-red-500">*</span></Label>
          <Input type="number" step="0.1" disabled={isReadOnly} {...register('berat', { required: true })} className={errors.berat ? 'border-red-500' : ''} />
          {errors.berat && <span className="text-xs font-medium text-red-500">{errors.berat.message || "Wajib diisi"}</span>}
        </div>
        <div className="space-y-1.5">
          <Label>Tinggi Badan (CM)<span className="text-red-500">*</span></Label>
          <Input type="number" step="0.01" disabled={isReadOnly} {...register('tinggi', { required: true })} className={errors.tinggi ? 'border-red-500' : ''} />
          {errors.tinggi && <span className="text-xs font-medium text-red-500">{errors.tinggi.message || "Wajib diisi"}</span>}
        </div>
        <div className="space-y-1.5">
          <Label>LiLA (CM)<span className="text-red-500">*</span></Label>
          <Input type="number" step="0.1" disabled={isReadOnly} {...register('lila', { required: true })} className={errors.lila ? 'border-red-500' : ''} />
          {errors.lila && <span className="text-xs font-medium text-red-500">{errors.lila.message || "Wajib diisi"}</span>}
        </div>
      </div>
      {!isReadOnly && (
        <Button type="submit" disabled={isSubmitting} className="w-full bg-pink-600 hover:bg-pink-700 text-white">
          {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Simpan Pengukuran
        </Button>
      )}
    </form>
  );
};

export default FormMeja2;
