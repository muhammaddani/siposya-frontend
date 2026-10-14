import { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Loader2,
  X,
  Filter
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useDebounce } from 'use-debounce';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { toast } from 'sonner';
import { useNagari } from '@/hooks/useMasterData';



import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

const posyanduSchema = z.object({
  nama_posyandu: z.string().min(3, "Nama posyandu minimal 3 karakter"),
  nagari_id: z.string().or(z.number()).transform(val => String(val)).refine(val => val.length > 0, "Nagari wajib dipilih"),
  alamat_lengkap: z.string().min(5, "Alamat lengkap wajib diisi (minimal 5 karakter)"),
});

const PosyanduManagement = () => {
  const { data: nagaris = [], isLoading: isNagarisLoading } = useNagari();

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch] = useDebounce(searchQuery, 300);
  const [filterNagari, setFilterNagari] = useState('all');
  const [page, setPage] = useState(1);
  const [showFilter, setShowFilter] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const { data: posyanduResponse, isLoading: isPosyandusLoading } = useQuery({
    queryKey: ['master', 'posyandu', debouncedSearch, page, filterNagari],
    queryFn: async () => {
      const res = await api.get('/master/posyandu', {
        params: { search: debouncedSearch || undefined, page, nagari_id: filterNagari === 'all' ? undefined : filterNagari }
      });
      return res.data.data;
    }
  });

  const posyandus = posyanduResponse?.data || [];
  const totalPages = posyanduResponse?.last_page || 1;

  const isLoading = isPosyandusLoading || isNagarisLoading;

  // Form State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, id: null, nama: '' });

  const { register, handleSubmit: hookFormSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(posyanduSchema),
    defaultValues: {
      nama_posyandu: '',
      nagari_id: '',
      alamat_lengkap: ''
    }
  });

  const handleOpenDialog = (posyandu = null) => {
    if (posyandu) {
      setEditingId(posyandu.id);
      reset({
        nama_posyandu: posyandu.nama_posyandu,
        nagari_id: String(posyandu.nagari_id),
        alamat_lengkap: posyandu.alamat_lengkap || ''
      });
    } else {
      setEditingId(null);
      reset({
        nama_posyandu: '',
        nagari_id: nagaris[0] ? String(nagaris[0].id) : '',
        alamat_lengkap: ''
      });
    }
    setIsDialogOpen(true);
  };

  const onSubmit = async (data) => {
    try {
      if (editingId) {
        await api.put(`/master/posyandu/${editingId}`, data);
        toast.success('Posyandu berhasil diperbarui');
      } else {
        await api.post('/master/posyandu', data);
        toast.success('Posyandu berhasil ditambahkan');
      }
      setIsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['master', 'posyandu'] });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan Posyandu');
    }
  };

  const confirmDelete = (id, nama) => {
    setDeleteDialog({ isOpen: true, id, nama });
  };

  const executeDelete = async () => {
    try {
      await api.delete(`/master/posyandu/${deleteDialog.id}`);
      toast.success('Posyandu berhasil dihapus');
      queryClient.invalidateQueries({ queryKey: ['master', 'posyandu'] });
      setDeleteDialog({ isOpen: false, id: null, nama: '' });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menghapus Posyandu. Pastikan tidak ada data yang terikat.');
      setDeleteDialog({ isOpen: false, id: null, nama: '' });
    }
  };

  const filteredPosyandus = posyandus.filter(p => {
    const matchesSearch = p.nama_posyandu?.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
                          p.nagari?.nama_nagari?.toLowerCase().includes(debouncedSearch.toLowerCase());
    const matchesNagari = filterNagari === 'all' || p.nagari_id === parseInt(filterNagari);
    return matchesSearch && matchesNagari;
  });

  return (
    <div className="max-w-7xl mx-auto w-full p-4 md:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Manajemen Posyandu
          </h1>
          <p className="text-sm text-slate-500 mt-1 hidden md:block">Kelola master data Posyandu dan Lokasi.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-visible">
        <div className="p-3 md:p-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-slate-50/50 rounded-t-xl">
          <div className="flex gap-2 w-full md:max-w-md">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Cari nama posyandu atau nagari..."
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
            {nagaris.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => setShowFilter(!showFilter)} className="md:hidden shrink-0 h-9 px-3">
                <Filter className="h-4 w-4" />
              </Button>
            )}
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            {nagaris.length > 0 && (
              <div className={`${showFilter ? 'block' : 'hidden'} md:block w-full sm:w-48`}>
                <Select value={filterNagari} onValueChange={(val) => { setFilterNagari(val); setPage(1); }}>
                  <SelectTrigger className="h-9 w-full bg-white focus:ring-teal-500">
                    <SelectValue placeholder="Semua Nagari">
                      {(val) => {
                        if (!val || val === 'all') return 'Semua Nagari';
                        return nagaris.find(n => String(n.id) === val)?.nama_nagari || 'Semua Nagari';
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false} align="start">
                    <SelectItem value="all">Semua Nagari</SelectItem>
                    {nagaris.map(n => (
                      <SelectItem key={n.id} value={String(n.id)}>{n.nama_nagari}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <Button onClick={() => handleOpenDialog()} size="sm" className="bg-teal-600 hover:bg-teal-700 h-9 w-full sm:w-auto shadow-sm text-white">
              <Plus className="h-4 w-4 mr-2" />
              Posyandu Baru
            </Button>
          </div>
        </div>
        <div className="p-0">
          <div className="px-4 pt-2 pb-4 md:p-0">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100 text-sm sticky top-0 z-10 shadow-sm border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-slate-700 w-12 text-center">No</th>
                    <th className="px-4 py-3 font-semibold text-slate-700">Nama Posyandu</th>
                    <th className="px-4 py-3 font-semibold text-slate-700">Nagari</th>
                    <th className="px-4 py-3 font-semibold text-slate-700">Alamat Lengkap</th>
                    <th className="px-4 py-3 font-semibold text-slate-700 text-center w-32">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan="5" className="px-4 py-8 text-center text-slate-500">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                        Memuat data...
                      </td>
                    </tr>
                  ) : filteredPosyandus.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-4 py-8 text-center text-slate-500">
                        Tidak ada data posyandu.
                      </td>
                    </tr>
                  ) : (
                    filteredPosyandus.map((p, index) => (
                      <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-600 text-center font-medium">{(posyanduResponse?.from || 1) + index}</td>
                        <td className="px-4 py-3 font-medium text-slate-900">{p.nama_posyandu}</td>
                        <td className="px-4 py-3 text-slate-600">{p.nagari?.nama_nagari}</td>
                        <td className="px-4 py-3 text-slate-600 truncate max-w-xs" title={p.alamat_lengkap}>
                          {p.alamat_lengkap || '-'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(p)} className="text-teal-600 hover:text-teal-700 hover:bg-teal-50">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => confirmDelete(p.id, p.nama_posyandu)} className="text-red-500 hover:text-red-700 hover:bg-red-50">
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
            <div className="grid grid-cols-1 gap-4 md:hidden">
              {filteredPosyandus.length > 0 && filteredPosyandus.map((p, index) => (
                <div key={p.id} className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm flex flex-col gap-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-slate-100 text-slate-500 text-xs font-semibold px-2 py-0.5 rounded-md shrink-0">
                          #{(posyanduResponse?.from || 1) + index}
                        </span>
                        <h3 className="font-semibold text-slate-900">{p.nama_posyandu}</h3>
                      </div>
                      <p className="text-sm text-slate-500">Nagari: {p.nagari?.nama_nagari}</p>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 mt-2">
                    <strong className="text-slate-800 block mb-1">Alamat:</strong>
                    {p.alamat_lengkap || '-'}
                  </div>
                  <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-slate-100">
                    <Button variant="outline" size="sm" onClick={() => handleOpenDialog(p)} className="text-teal-600 h-8">
                      <Edit className="h-4 w-4 mr-1" /> Edit
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => confirmDelete(p.id, p.nama_posyandu)} className="text-red-500 h-8 hover:bg-red-50 hover:text-red-600">
                      <Trash2 className="h-4 w-4 mr-1" /> Hapus
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {totalPages > 1 && (
            <div className="border-t border-slate-200 bg-white sticky bottom-0 z-20 rounded-b-xl shadow-[0_-4px_10px_rgba(0,0,0,0.03)]">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
                disabled={isLoading}
              />
            </div>
          )}
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md md:max-w-lg max-h-[90vh] overflow-y-auto flex flex-col p-6">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Posyandu' : 'Tambah Posyandu'}</DialogTitle>
            <DialogDescription className="hidden md:block">
              Pastikan Anda memilih wilayah Nagari yang tepat.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={hookFormSubmit(onSubmit)} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nama_posyandu">Nama Posyandu<span className="text-red-500">*</span></Label>
              <Input
                id="nama_posyandu"
                {...register('nama_posyandu')}
                placeholder="Contoh: Mawar 1"
              />
              {errors.nama_posyandu && <p className="text-xs text-red-500">{errors.nama_posyandu.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="nagari_id">Nagari<span className="text-red-500">*</span></Label>
              <select
                id="nagari_id"
                {...register('nagari_id')}
                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="" disabled>Pilih Nagari...</option>
                {nagaris.map(n => (
                  <option key={n.id} value={String(n.id)}>{n.nama_nagari}</option>
                ))}
              </select>
              {errors.nagari_id && <p className="text-xs text-red-500">{errors.nagari_id.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="alamat_lengkap">Alamat Lengkap<span className="text-red-500">*</span></Label>
              <Input
                id="alamat_lengkap"
                {...register('alamat_lengkap')}
                placeholder="Jalan / Jorong"
              />
              {errors.alamat_lengkap && <p className="text-xs text-red-500">{errors.alamat_lengkap.message}</p>}
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-4 border-t border-slate-100 mt-6">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setIsDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700">
                {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                Simpan
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus */}
      <Dialog open={deleteDialog.isOpen} onOpenChange={(isOpen) => !isOpen && setDeleteDialog({ isOpen: false, id: null, nama: '' })} disablePointerDismissal={false}>
        <DialogContent className="w-[95vw] sm:max-w-md p-6">
          <DialogHeader>
            <DialogTitle className="text-xl text-red-600 flex items-center gap-2">
              <Trash2 className="h-5 w-5" /> Konfirmasi Hapus
            </DialogTitle>
            <DialogDescription>
              Hapus posyandu <strong>{deleteDialog.nama}</strong>? Tindakan ini tidak dapat dibatalkan. Pastikan tidak ada data bayi/ibu yang masih terikat.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 mt-6 pt-4 border-t border-slate-100">
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setDeleteDialog({ isOpen: false, id: null, nama: '' })}>Batal</Button>
            <Button variant="destructive" className="w-full sm:w-auto" onClick={executeDelete}>Hapus Posyandu</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PosyanduManagement;
