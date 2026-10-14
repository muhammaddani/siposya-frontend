import { useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle, Loader2 } from 'lucide-react';
import api from '@/lib/axios';
import { Button } from "@/components/ui/button";

const FormMeja3 = ({ kunjunganId, onSuccess, isReadOnly }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onConfirm = async () => {
    setIsSubmitting(true);
    try {
      await api.put(`/kunjungan/nifas/${kunjunganId}/catat`);
      toast.success('Pencatatan Buku KIA selesai.');
      onSuccess();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="py-6 text-center space-y-4">
      <div className="bg-blue-50 text-blue-800 p-4 rounded-lg text-sm text-left mb-6 border border-blue-100">
        Silakan pindahkan hasil pengukuran Langkah 2 ke dalam Buku KIA Ibu Nifas. Jika sudah selesai, klik tombol di bawah untuk memanggil ibu ke Langkah 4.
      </div>
      {!isReadOnly && (
        <Button onClick={onConfirm} disabled={isSubmitting} className="w-full bg-blue-600 hover:bg-blue-700">
          {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
          Konfirmasi Selesai Catat KIA
        </Button>
      )}
    </div>
  );
};

export default FormMeja3;
