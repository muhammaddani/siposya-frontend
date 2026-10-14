import { useState } from 'react';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Loader2,
  MapPin,
  X
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useDebounce } from 'use-debounce';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { toast } from 'sonner';

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

const nagariSchema = z.object({
  nama_nagari: z.string().min(3, "Nama nagari minimal 3 karakter"),
});

const DataNagari = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch] = useDebounce(searchQuery, 300);
  const queryClient = useQueryClient();

  const { data: nagariResponse, isLoading } = useQuery({
    queryKey: ['master', 'nagari'],
    queryFn: async () => {
      const res = await api.get('/master/nagari');
      return res.data.data;
    }
  });

  const nagaris = nagariResponse || [];

  // Form State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, id: null, nama: '' });

  const { register, handleSubmit: hookFormSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(nagariSchema),
    defaultValues: {
      nama_nagari: '',
    }
  });

  const handleOpenDialog = (nagari = null) => {
    if (nagari) {
      setEditingId(nagari.id);
      reset({
        nama_nagari: nagari.nama_nagari,
      });
    } else {
      setEditingId(null);
      reset({
        nama_nagari: '',
      });
    }
    setIsDialogOpen(true);
  };

  const onSubmit = async (data) => {
    try {
      if (editingId) {
        await api.put(`/master/nagari/${editingId}`, data);
        toast.success('Nagari berhasil diperbarui');
      } else {
        await api.post('/master/nagari', data);
        toast.success('Nagari berhasil ditambahkan');
      }
      setIsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['master', 'nagari'] });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan Nagari');
    }
  };

  const confirmDelete = (id, nama) => {
    setDeleteDialog({ isOpen: true, id, nama });
  };

  const executeDelete = async () => {
    try {
      await api.delete(`/master/nagari/${deleteDialog.id}`);
      toast.success('Nagari berhasil dihapus');
      queryClient.invalidateQueries({ queryKey: ['master', 'nagari'] });
      setDeleteDialog({ isOpen: false, id: null, nama: '' });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menghapus Nagari. Pastikan tidak ada Posyandu yang terikat.');
      setDeleteDialog({ isOpen: false, id: null, nama: '' });
    }
  };

  const filteredNagaris = nagaris.filter(n => 
    n.nama_nagari?.toLowerCase().includes(debouncedSearch.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto w-full p-4 md:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Manajemen Data Nagari
          </h1>
          <p className="text-sm text-slate-500 mt-1 hidden md:block">Kelola master data wilayah administratif Nagari.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-visible">
        <div className="p-3 md:p-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-slate-50/50 rounded-t-xl">
          <div className="flex gap-2 w-full md:max-w-md">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Cari nama nagari..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-9 bg-white h-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <Button 
              onClick={() => handleOpenDialog()} 
              size="sm" 
              className="bg-teal-600 hover:bg-teal-700 h-9 w-full sm:w-auto shadow-sm text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Tambah Nagari
            </Button>
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto min-h-[400px]">
          <table className="w-full text-left text-sm whitespace-nowrap hidden md:table">
            <thead className="bg-slate-100 text-sm sticky top-0 z-10 shadow-sm border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold text-slate-700 w-12 text-center">No</th>
                <th className="px-4 py-3 font-semibold text-slate-700">Nama Nagari</th>
                <th className="px-4 py-3 font-semibold text-slate-700 text-center">Jumlah Posyandu</th>
                <th className="px-4 py-3 font-semibold text-slate-700 text-center w-32">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-slate-500">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-teal-600 mb-2" />
                    Memuat data nagari...
                  </td>
                </tr>
              ) : filteredNagaris.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-slate-500">
                    <MapPin className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                    <p className="text-lg font-medium text-slate-600">Tidak ada data nagari</p>
                    <p className="text-sm mt-1">Coba sesuaikan kata kunci pencarian atau tambah data baru.</p>
                  </td>
                </tr>
              ) : (
                filteredNagaris.map((nagari, index) => (
                  <tr key={nagari.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 text-center font-medium text-slate-500">{index + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-800">{nagari.nama_nagari}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-slate-600 font-medium">
                        {nagari.posyandus_count || 0} Posyandu
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                        <Button
                          variant="ghost" 
                          size="icon"
                          onClick={() => handleOpenDialog(nagari)}
                          className="text-teal-600 hover:text-teal-700 hover:bg-teal-50"
                          title="Edit Nagari"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost" 
                          size="icon"
                          onClick={() => confirmDelete(nagari.id, nagari.nama_nagari)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          title="Hapus Nagari"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="grid grid-cols-1 gap-4 md:hidden p-4">
          {filteredNagaris.length > 0 && filteredNagaris.map((nagari, index) => (
            <div key={nagari.id} className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm flex flex-col gap-2">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2 mb-1">
                  <span className="bg-slate-100 text-slate-500 text-xs font-semibold px-2 py-0.5 rounded-md shrink-0">
                    #{index + 1}
                  </span>
                  <h3 className="font-semibold text-slate-900">{nagari.nama_nagari}</h3>
                </div>
              </div>
              <div className="text-sm text-slate-600 mt-1">
                <strong>Jumlah Posyandu:</strong> {nagari.posyandus_count || 0} Posyandu
              </div>
              <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-slate-100">
                <Button variant="outline" size="sm" onClick={() => handleOpenDialog(nagari)} className="text-teal-600 h-8">
                  <Edit className="h-4 w-4 mr-1" /> Edit
                </Button>
                <Button variant="outline" size="sm" onClick={() => confirmDelete(nagari.id, nagari.nama_nagari)} className="text-red-500 h-8 hover:bg-red-50 hover:text-red-600">
                  <Trash2 className="h-4 w-4 mr-1" /> Hapus
                </Button>
              </div>
            </div>
          ))}
          {filteredNagaris.length === 0 && !isLoading && (
            <div className="text-center py-8 text-slate-500 bg-white border border-slate-200 rounded-lg">
              Tidak ada data nagari.
            </div>
          )}
        </div>
      </div>

      {/* Dialog Form Tambah/Edit */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-xl text-teal-800">
              {editingId ? 'Edit Data Nagari' : 'Tambah Nagari Baru'}
            </DialogTitle>
            <DialogDescription className="hidden md:block">
              {editingId ? 'Ubah informasi nagari.' : 'Masukkan nama nagari baru ke dalam sistem.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={hookFormSubmit(onSubmit)} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="nama_nagari" className="text-slate-700">Nama Nagari <span className="text-red-500">*</span></Label>
              <Input
                id="nama_nagari"
                placeholder="Contoh: Muaro Bodi"
                {...register('nama_nagari')}
                className={`focus-visible:ring-teal-500 ${errors.nama_nagari ? 'border-red-500' : ''}`}
              />
              {errors.nama_nagari && (
                <p className="text-sm text-red-500 mt-1">{errors.nama_nagari.message}</p>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 mt-6 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} disabled={isSubmitting}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-teal-600 hover:bg-teal-700 text-white">
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  'Simpan'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus */}
      <Dialog open={deleteDialog.isOpen} onOpenChange={(open) => setDeleteDialog(prev => ({ ...prev, isOpen: open }))} disablePointerDismissal={false}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-xl text-red-600 flex items-center gap-2">
              <Trash2 className="h-5 w-5" /> Konfirmasi Hapus
            </DialogTitle>
            <DialogDescription className="text-slate-600 mt-2">
              Apakah Anda yakin ingin menghapus nagari <span className="font-semibold text-slate-800">"{deleteDialog.nama}"</span>?
              <br/><br/>
              Tindakan ini tidak dapat dibatalkan. Pastikan tidak ada Posyandu yang terhubung dengan nagari ini sebelum menghapusnya.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 mt-6 pt-4 border-t border-slate-100">
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setDeleteDialog({ isOpen: false, id: null, nama: '' })}>
              Batal
            </Button>
            <Button variant="destructive" className="w-full sm:w-auto" onClick={executeDelete}>
              Ya, Hapus
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DataNagari;
