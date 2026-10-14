import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { CheckCircle, Loader2 } from 'lucide-react';
import api from '@/lib/axios';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const FormMeja5 = ({ kunjunganId, initialData, onSuccess, isReadOnly }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: {
      edukasi: initialData?.edukasi || '',
      menyusui: initialData?.menyusui ?? false,
      kb_pasca_persalinan: initialData?.kb_pasca_persalinan || '',
    }
  });

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      await api.put(`/kunjungan/nifas/${kunjunganId}/edukasi`, data);
      toast.success('Kunjungan Ibu Nifas Selesai!');
      onSuccess();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan data edukasi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-4 py-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="hidden sm:block invisible">Spacer</Label>
          <label className="flex items-center space-x-2 bg-purple-50 p-3 rounded-lg border border-purple-200">
            <input type="checkbox" disabled={isReadOnly} {...register('menyusui')} className="rounded text-purple-600 focus:ring-purple-500 h-4 w-4" />
            <span className="text-sm font-medium">Menyusui</span>
          </label>
        </div>

        <div className="space-y-1.5">
          <Label>KB Pasca Persalinan</Label>
          <Input 
            placeholder="Contoh: Pil, Kondom, Suntik 3 Bulan (Kosongkan bila tidak ada)" 
            disabled={isReadOnly} 
            {...register('kb_pasca_persalinan')} 
            className={errors.kb_pasca_persalinan ? 'border-red-500' : ''} 
          />
          {errors.kb_pasca_persalinan && <span className="text-xs font-medium text-red-500">Isian tidak valid</span>}
        </div>
      </div>

      <div className="space-y-2 mt-2 pt-4 border-t border-slate-100">
        <Label>Materi Edukasi yang Diberikan<span className="text-red-500">*</span></Label>
        <Textarea 
          placeholder="Tuliskan materi edukasi atau penyuluhan yang diberikan kepada Ibu Nifas..." 
          disabled={isReadOnly} 
          {...register('edukasi', { required: true, minLength: 10 })} 
          className={`min-h-[120px] ${errors.edukasi ? 'border-red-500' : ''}`} 
        />
        {errors.edukasi && <span className="text-xs font-medium text-red-500">Edukasi wajib diisi minimal 10 karakter</span>}
      </div>

      {!isReadOnly && (
        <Button type="submit" disabled={isSubmitting} className="w-full bg-purple-600 hover:bg-purple-700 text-white mt-4">
          {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
          Tutup Kunjungan (Selesai)
        </Button>
      )}
    </form>
  );
};

export default FormMeja5;
