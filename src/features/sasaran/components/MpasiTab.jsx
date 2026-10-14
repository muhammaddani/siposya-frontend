import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
// Removed date-fns
import { Loader2, CheckCircle2, Pencil, Trash2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
// Removed missing checkbox import
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { todayLocal } from '@/lib/utils';

const mpasiItems = [
  { id: 'asi', label: 'ASI (Air Susu Ibu)' },
  { id: 'mpasi_sereal', label: 'Biji-bijian, Akar, Umbi' },
  { id: 'mpasi_kacang', label: 'Kacang-kacangan' },
  { id: 'mpasi_susu', label: 'Susu / Produk Olahan' },
  { id: 'mpasi_daging_unggas', label: 'Daging, Ikan, Unggas' },
  { id: 'mpasi_telur', label: 'Telur' },
  { id: 'mpasi_buah_sayur_vita', label: 'Buah / Sayur Kaya Vit A' },
  { id: 'mpasi_buah_sayur_lain', label: 'Buah / Sayur Lainnya' },
];

const MpasiTab = ({ id }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    // Key sama dengan Meja 5 & Resume (endpoint yang sama), agar cache-nya ikut segar.
    queryKey: ['histori-mpasi', id],
    queryFn: async () => {
      const response = await api.get(`/monitoring-mpasi/balita/${id}`);
      return response.data.data;
    },
    enabled: !!id,
  });

  const defaultFormValues = useMemo(() => ({
    tanggal_monitoring: todayLocal(),
    catatan_tambahan: '',
    dapat_intervensi: false,
    ...mpasiItems.reduce((acc, curr) => ({ ...acc, [curr.id]: false }), {})
  }), []);

  const { register, handleSubmit, control, reset, setValue } = useForm({
    defaultValues: defaultFormValues
  });

  // Effect to handle editing mode population
  useEffect(() => {
    if (editingItem) {
      Object.keys(defaultFormValues).forEach(key => {
        if (key === 'tanggal_monitoring') {
          setValue(key, String(editingItem[key]).substring(0, 10));
        } else {
          setValue(key, editingItem[key] !== null ? editingItem[key] : '');
        }
      });
      setIsOpen(true);
    } else {
      reset(defaultFormValues);
    }
  }, [editingItem, setValue, reset, defaultFormValues]);

  // Riwayat MPASI balita ini + daftar balita di halaman Monitoring MPASI (memuat status evaluasi).
  const invalidateMpasi = () => {
    queryClient.invalidateQueries({ queryKey: ['histori-mpasi', id] });
    queryClient.invalidateQueries({ queryKey: ['sasaran', 'balita'] });
  };

  const mutationUpdate = useMutation({
    mutationFn: (formData) => api.put(`/monitoring-mpasi/${editingItem.id}`, formData),
    onSuccess: () => {
      toast.success('Evaluasi MPASI berhasil diperbarui!');
      invalidateMpasi();
      closeDialog();
    },
    onError: (error) => {
      const responseData = error.response?.data;
      if (responseData?.errors) {
        const firstErrorMsg = Object.values(responseData.errors)[0][0];
        toast.error(firstErrorMsg);
      } else {
        toast.error(responseData?.message || 'Gagal memperbarui data MPASI');
      }
    },
  });

  const mutationDelete = useMutation({
    mutationFn: (itemId) => api.delete(`/monitoring-mpasi/${itemId}`),
    onSuccess: () => {
      toast.success('Catatan evaluasi dihapus.');
      invalidateMpasi();
      setDeleteItem(null);
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Gagal menghapus evaluasi')
  });

  const onSubmit = (formData) => {
    if (editingItem) {
      mutationUpdate.mutate(formData);
    }
  };

  const closeDialog = () => {
    setIsOpen(false);
    setEditingItem(null);
    reset(defaultFormValues);
  };

  const isPending = mutationUpdate.isPending;

  return (
    <div>
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) closeDialog(); else setIsOpen(true); }}>
        <DialogContent className="w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[90vh] overflow-y-auto bg-slate-50 p-4 sm:p-6 rounded-xl">
          <DialogHeader>
            <DialogTitle>Edit Monitoring MPASI</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })} className="space-y-6 pt-4">
            <input type="hidden" {...register('tanggal_monitoring')} />

            <div className="space-y-3">
              <Label className="text-base font-semibold flex flex-col">
                <span>Ceklis MPASI yang diberikan anak kemarin:</span>
                <span className="text-xs font-normal text-slate-500">(Standar Gizi Seimbang: Minimal 5 jenis)</span>
              </Label>
              <div className="grid sm:grid-cols-2 gap-3 p-4 bg-slate-50 rounded-lg border">
                {mpasiItems.map((item) => (
                  <div key={item.id} className="flex items-center space-x-2">
                    <Controller
                      name={item.id}
                      control={control}
                      render={({ field }) => (
                        <input
                          type="checkbox"
                          id={item.id}
                          checked={field.value}
                          onChange={field.onChange}
                          className="w-4 h-4 text-teal-600 bg-white border-slate-300 rounded focus:ring-teal-500 focus:ring-2"
                        />
                      )}
                    />
                    <Label htmlFor={item.id} className="font-normal cursor-pointer text-sm">{item.label}</Label>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-base font-semibold">Intervensi Lanjutan</Label>
              <div className="p-4 bg-amber-50 rounded-lg border border-amber-100">
                <div className="flex items-center space-x-2">
                  <Controller
                    name="dapat_intervensi"
                    control={control}
                    render={({ field }) => (
                      <input
                        type="checkbox"
                        id="dapat_intervensi"
                        checked={field.value}
                        onChange={field.onChange}
                        className="w-4 h-4 text-amber-600 bg-white border-slate-300 rounded focus:ring-amber-500 focus:ring-2"
                      />
                    )}
                  />
                  <Label htmlFor="dapat_intervensi" className="font-medium cursor-pointer text-sm text-amber-900">Anak diberikan intervensi (Rujukan/Tindakan Khusus)</Label>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Catatan Tambahan (Opsional)</Label>
              <Textarea placeholder="Keterangan lain..." {...register('catatan_tambahan')} />
            </div>

            <div className="mt-8 pt-4 flex flex-col-reverse sm:flex-row justify-end gap-3 border-t border-slate-200">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={closeDialog}>Batal</Button>
              <Button type="submit" disabled={isPending} className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700">
                {isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : 'Simpan Evaluasi'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <div className="mt-0">
        {isLoading ? (
          <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-teal-500" /></div>
        ) : data?.length === 0 ? (
          <div className="text-center p-8 border border-dashed rounded-xl bg-slate-50 flex flex-col items-center justify-center">
            <AlertCircle className="w-8 h-8 text-slate-300 mb-2" />
            <p className="text-slate-500 text-sm">Belum ada catatan evaluasi MPASI untuk balita ini.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-5 pt-2">
            {data?.map((item) => {
              return (
                <div key={item.id} className="bg-white border rounded-xl p-4 shadow-sm relative hover:border-teal-300 transition-colors">
                  {(() => {
                    const triwulanIndex = Math.floor((item.umur_bulan - 6) / 3) + 1;
                    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI'][triwulanIndex - 1];
                    if (roman) {
                      return (
                        <div className="absolute top-0 left-0 bg-teal-600 text-white px-3 py-1 rounded-tl-xl rounded-br-lg font-bold text-xs z-10">
                          Triwulan {roman}
                        </div>
                      );
                    }
                    return null;
                  })()}
                  <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 flex items-center gap-1 sm:gap-2 z-10">
                    {!item.can_edit && user?.role === 'petugas_gizi' && new Date(item.tanggal_monitoring).toDateString() !== new Date().toDateString() && (
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100/80 text-slate-600 text-[10px] font-medium border border-slate-200">
                        <AlertCircle className="w-3 h-3" />
                        <span>Hanya Petugas Terjadwal</span>
                      </div>
                    )}
                    {item.can_edit && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-blue-600 hover:bg-blue-50" onClick={() => setEditingItem(item)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                    )}
                    {item.can_delete && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50" onClick={() => setDeleteItem(item)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-col gap-1 mb-3 border-b pb-3 pt-6 sm:pt-5 text-sm">
                    <div className="grid grid-cols-[60px_10px_1fr] gap-x-1">
                      <span className="text-slate-500 font-semibold">Tanggal</span>
                      <span className="text-slate-500 font-semibold text-center">:</span>
                      <span className="font-semibold text-slate-600">{new Date(item.tanggal_monitoring).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</span>

                      <span className="text-slate-500 font-semibold mt-1">Usia</span>
                      <span className="text-slate-500 font-semibold text-center mt-1">:</span>
                      <span className="font-semibold text-slate-600 mt-1">{item.umur_bulan} bulan</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
                    {mpasiItems.map(mpasi => {
                      const isChecked = item[mpasi.id];
                      return (
                        <div key={mpasi.id} className={`flex items-start gap-2 text-xs ${isChecked ? 'text-teal-700 font-medium' : 'text-slate-400'}`}>
                          {isChecked ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-slate-300 mt-0.5 shrink-0"></div>}
                          <span className="leading-tight break-words flex-1 min-w-0">{mpasi.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">

                    <div className={`px-2 py-1 rounded-md text-xs font-medium border ${item.dapat_intervensi ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                      {item.dapat_intervensi ? '✓ Mendapat Intervensi' : 'Tidak Ada Intervensi'}
                    </div>
                  </div>

                  {item.catatan_tambahan && (
                    <div className="mt-4 text-sm text-slate-600 bg-amber-50/50 p-3 rounded-lg border border-amber-100/50 flex gap-2">
                      <span className="font-semibold text-amber-800 shrink-0">Catatan:</span>
                      <span className="text-amber-900/80">{item.catatan_tambahan}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteItem} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Catatan MPASI?</AlertDialogTitle>
            <AlertDialogDescription>
              Tindakan ini tidak dapat dibatalkan. Catatan MPASI untuk tanggal {deleteItem ? new Date(deleteItem.tanggal_monitoring).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : ''} akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => mutationDelete.mutate(deleteItem.id)}
              className="bg-red-600 hover:bg-red-700"
              disabled={mutationDelete.isPending}
            >
              {mutationDelete.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Ya, Hapus'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MpasiTab;
