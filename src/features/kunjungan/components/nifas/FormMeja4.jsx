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
      pemberian_vit_a: initialData?.pemberian_vit_a ?? false,
    }
  });

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    // Convert string 'true'/'false' to actual booleans for the backend if needed, or backend can cast it.
    // In React hook form select, values are strings.
    const payload = {
      ...data
    };

    try {
      await api.put(`/kunjungan/nifas/${kunjunganId}/tindakan`, payload);
      toast.success('Tindakan medis Nifas berhasil disimpan!');
      onSuccess();
    } catch (error) {
      if (error.response?.status === 422 && error.response?.data?.errors) {
        const backendErrors = error.response.data.errors;
        for (const key in backendErrors) {
          setError(key, { type: 'server', message: backendErrors[key][0] });
        }
        toast.error('Terdapat isian yang tidak valid, mohon periksa form.');
      } else {
        toast.error(error.response?.data?.message || 'Gagal menyimpan tindakan.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-4 py-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Tekanan Darah (mmHg)<span className="text-red-500">*</span></Label>
          <Input 
            placeholder="Contoh: 120/80" 
            disabled={isReadOnly} 
            {...register('tekanan_darah', { required: true, pattern: /^\d{2,3}\/\d{2,3}$/ })} 
            className={errors.tekanan_darah ? 'border-red-500' : ''} 
          />
          {errors.tekanan_darah && <span className="text-xs font-medium text-red-500">Wajib diisi format valid (misal 120/80)</span>}
        </div>

        <div className="space-y-1.5">
          <Label className="hidden sm:block invisible">Spacer</Label>
          <label className="flex items-center space-x-2 bg-indigo-50 p-3 rounded-lg border border-indigo-200">
            <input type="checkbox" disabled={isReadOnly} {...register('pemberian_vit_a')} className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4" />
            <span className="text-sm font-medium">Pemberian Vitamin A</span>
          </label>
        </div>


      </div>
      
      {!isReadOnly && (
        <Button type="submit" disabled={isSubmitting} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white mt-4">
          {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Simpan Tindakan Nakes
        </Button>
      )}
    </form>
  );
};

export default FormMeja4;
