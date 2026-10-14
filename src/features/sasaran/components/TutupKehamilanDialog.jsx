import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Loader2, ArchiveRestore } from 'lucide-react';
import api from '@/lib/axios';
import { useQueryClient } from '@tanstack/react-query';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { todayLocal } from '@/lib/utils';

const TutupKehamilanDialog = ({ isOpen, onClose, bumil }) => {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [pendingData, setPendingData] = useState(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
    reset
  } = useForm({
    defaultValues: {
      status: '',
      tanggal_selesai: todayLocal(),
      catatan: '',
      // Relasi diserialisasi Laravel sebagai snake_case (kehamilan_aktif), bukan kehamilanAktif.
      persalinan_ke: bumil?.kehamilan_aktif?.kehamilan_ke || '',
      tempat_persalinan: ''
    }
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const selectedStatus = watch('status');

  const onSubmit = (data) => {
    if (!bumil?.id) return;
    setPendingData(data);
    setIsAlertOpen(true);
  };

  const executeTutup = async () => {
    if (!pendingData || !bumil?.id) return;
    const data = pendingData;
    setIsAlertOpen(false);
    
    setIsSubmitting(true);
    try {
      // Field persalinan hanya relevan untuk status 'selesai' (melahirkan).
      const payload = data.status === 'selesai'
        ? data
        : { status: data.status, tanggal_selesai: data.tanggal_selesai, catatan: data.catatan };
      await api.put(`/sasaran/bumil/${bumil.id}/tutup-kehamilan`, payload);
      toast.success(`Kehamilan berhasil ditutup dengan status: ${data.status === 'selesai' ? 'Selesai/Melahirkan' : 'Keguguran'}.`);
      // Sintaks v5 (objek filter). Bentuk array lama meng-invalidasi SEMUA query.
      queryClient.invalidateQueries({ queryKey: ['sasaran', 'bumil'] });
      queryClient.invalidateQueries({ queryKey: ['riwayat', 'bumil', bumil.id] });
      reset();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menutup kehamilan.');
    } finally {
      setIsSubmitting(false);
      setPendingData(null);
    }
  };

  if (!bumil) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] overflow-y-auto border-l-4 border-l-rose-500 p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center text-rose-700">
            <ArchiveRestore className="w-5 h-5 mr-2" />
            Tutup Kehamilan Aktif
          </DialogTitle>
          <DialogDescription>
            Akhiri masa kehamilan untuk <strong>{bumil.nama_ibu}</strong>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="status" className="text-slate-700">Status Akhir Kehamilan<span className="text-red-500">*</span></Label>
            <select
              id="status"
              className={`flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 ${errors.status ? 'border-red-500' : 'border-slate-300'}`}
              {...register('status', { required: 'Pilih status akhir' })}
            >
              <option value="">Pilih...</option>
              <option value="selesai">Melahirkan</option>
              <option value="keguguran">Keguguran</option>
            </select>
            {errors.status && <p className="text-xs text-red-500">{errors.status.message}</p>}
            <p className="text-xs text-slate-500 mt-1">
              *Catatan: Jika ibu sudah melahirkan dan bayinya didaftarkan di Posyandu, status ini akan otomatis tertutup dan masuk ke masa Nifas.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tanggal_selesai" className="text-slate-700">
              {selectedStatus === 'selesai' ? 'Tanggal Persalinan' : 'Tanggal Kejadian'}<span className="text-red-500">*</span>
            </Label>
            <Input
              id="tanggal_selesai"
              type="date"
              min={bumil?.kehamilan_aktif?.hpht || undefined}
              max={todayLocal()}
              {...register('tanggal_selesai', {
                required: 'Tanggal wajib diisi',
                validate: (v) => !bumil?.kehamilan_aktif?.hpht || v >= bumil.kehamilan_aktif.hpht || 'Tanggal tidak boleh sebelum HPHT',
              })}
              className={errors.tanggal_selesai ? 'border-red-500' : ''}
            />
            {errors.tanggal_selesai && <p className="text-xs text-red-500">{errors.tanggal_selesai.message}</p>}
          </div>

          {selectedStatus === 'selesai' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="persalinan_ke" className="text-slate-700">Persalinan Ke-<span className="text-red-500">*</span></Label>
                <Input
                  id="persalinan_ke"
                  type="number"
                  min="1"
                  {...register('persalinan_ke', { required: 'Wajib diisi jika melahirkan', min: { value: 1, message: 'Minimal 1' } })}
                  className={errors.persalinan_ke ? 'border-red-500' : ''}
                />
                {errors.persalinan_ke && <p className="text-xs text-red-500">{errors.persalinan_ke.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tempat_persalinan" className="text-slate-700">Tempat Persalinan<span className="text-red-500">*</span></Label>
                <Input
                  id="tempat_persalinan"
                  placeholder="Misal: RSUD, Bidan"
                  {...register('tempat_persalinan', { required: 'Wajib diisi jika melahirkan' })}
                  className={errors.tempat_persalinan ? 'border-red-500' : ''}
                />
                {errors.tempat_persalinan && <p className="text-xs text-red-500">{errors.tempat_persalinan.message}</p>}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="catatan" className="text-slate-700">Catatan Keterangan (Opsional)</Label>
            <Textarea
              id="catatan"
              placeholder="Tambahkan keterangan seperti metode, kondisi, dll."
              {...register('catatan')}
              rows={3}
              className="resize-none"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-4 border-t border-slate-100 mt-6">
            <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={onClose} disabled={isSubmitting}>
              Batal
            </Button>
            <Button type="submit" variant="destructive" className="w-full sm:w-auto bg-rose-600 hover:bg-rose-700 text-white" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Tutup Kehamilan
            </Button>
          </div>
        </form>
      </DialogContent>

      <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi Penutupan</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingData?.status === 'selesai' 
                ? 'Apakah Anda yakin ingin mencatat persalinan dan menutup kehamilan ini? Tindakan ini akan mengakhiri masa kehamilan dan ibu akan masuk ke masa nifas.' 
                : 'Apakah Anda yakin ingin mencatat keguguran dan menutup kehamilan ini? Tindakan ini akan mengakhiri masa kehamilan aktif.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction 
              onClick={(e) => {
                e.preventDefault();
                executeTutup();
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Ya, Tutup Kehamilan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
};

export default TutupKehamilanDialog;
