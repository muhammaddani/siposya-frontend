import { useState } from 'react';
import { useQuery, keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { Search, Plus, MoreVertical, FileEdit, Trash2, Activity, Baby, Loader2, ArrowUpDown, ArrowUp, ArrowDown, X, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { useDebounce } from 'use-debounce';
import api from '@/lib/axios';
import { formatDate } from '@/lib/utils';
import useAuthStore from '@/store/authStore';
import { usePosyandu } from '@/hooks/useMasterData';

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/ui/pagination";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PilihAlasanHapus from './PilihAlasanHapus';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

import BalitaForm from './BalitaForm';
import RiwayatBalitaDialog from './RiwayatBalitaDialog';
import { NikDisplay } from '@/components/ui/NikDisplay';

const BalitaList = () => {
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch] = useDebounce(searchTerm, 500);
  const [sortConfig, setSortConfig] = useState({ key: 'created_at', direction: 'desc' });
  const [showFilter, setShowFilter] = useState(false);

  // State untuk form
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const { user } = useAuthStore();
  const canAdd = user?.role === 'kader' || user?.role === 'bidan';
  const canDelete = user?.role === 'bidan';
  const { data: posyandus = [] } = usePosyandu();
  const globalRoles = ['admin', 'kepala_puskesmas', 'koordinator_imunisasi', 'koordinator_gizi', 'nakes', 'petugas_gizi'];
  const availablePosyandus = user && globalRoles.includes(user.role) ? posyandus : (user?.posyandus || []);
  const [filterPosyandu, setFilterPosyandu] = useState('all');
  const [selectedRiwayat, setSelectedRiwayat] = useState(null); // { id, nama }
  const [deleteItem, setDeleteItem] = useState(null); // { id, nama }
  const [isDeleting, setIsDeleting] = useState(false);

  const queryClient = useQueryClient();

  const { data: queryData, isLoading, isFetching } = useQuery({
    queryKey: ['sasaran', 'balita', page, debouncedSearch, sortConfig, filterPosyandu],
    queryFn: async () => {
      const response = await api.get('/sasaran/balita', {
        params: { 
          page, 
          search: debouncedSearch || undefined,
          sort_by: sortConfig.key,
          sort_dir: sortConfig.direction,
          posyandu_id: filterPosyandu === 'all' ? undefined : filterPosyandu
        }
      });
      return response.data.data;
    },
    placeholderData: keepPreviousData,
  });

  const data = queryData?.data || [];
  const pagination = {
    current: queryData?.meta?.current_page || queryData?.current_page || 1,
    total: queryData?.meta?.last_page || queryData?.last_page || 1,
    perPage: queryData?.meta?.per_page || queryData?.per_page || 15
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.total) {
      setPage(newPage);
    }
  };

  const handleOpenForm = (id = null) => {
    setEditingId(id);
    setIsFormOpen(true);
  };

  const handleFormSuccess = () => {
    setIsFormOpen(false);
    queryClient.invalidateQueries({ queryKey: ['sasaran', 'balita'] });
    // Pendaftaran balita bisa menutup kehamilan aktif ibunya secara otomatis (BE).
    queryClient.invalidateQueries({ queryKey: ['sasaran', 'bumil'] });
    queryClient.invalidateQueries({ queryKey: ['riwayat', 'bumil'] });
  };

  const handleSort = (key) => {
    setSortConfig((current) => {
      if (current.key === key) {
        if (current.direction === 'asc') return { key, direction: 'desc' };
        if (current.direction === 'desc') return { key: '', direction: '' }; // reset
      }
      return { key, direction: 'asc' };
    });
  };

  const renderSortIcon = (columnKey) => {
    if (sortConfig.key !== columnKey) return <ArrowUpDown className="h-3 w-3 text-slate-300" />;
    if (sortConfig.direction === 'asc') return <ArrowUp className="h-3 w-3 text-teal-600" />;
    if (sortConfig.direction === 'desc') return <ArrowDown className="h-3 w-3 text-teal-600" />;
    return <ArrowUpDown className="h-3 w-3 text-slate-300" />;
  };

  const formatUsia = (tglLahir) => {
    if (!tglLahir) return '-';
    const birthDate = new Date(tglLahir);
    const today = new Date();
    let months = (today.getFullYear() - birthDate.getFullYear()) * 12;
    months -= birthDate.getMonth();
    months += today.getMonth();
    if (today.getDate() < birthDate.getDate()) {
      months--;
    }
    if (months < 0) return '0 Bulan';
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    if (years === 0) return `${remainingMonths} Bulan`;
    if (remainingMonths === 0) return `${years} Tahun`;
    return `${years} Tahun ${remainingMonths} Bulan`;
  };

  const [alasanHapus, setAlasanHapus] = useState('');

  const handleDelete = (id, nama) => {
    setAlasanHapus('');
    setDeleteItem({ id, nama });
  };

  const confirmDelete = async () => {
    if (!deleteItem) return;
    setIsDeleting(true);
    try {
      await api.delete(`/sasaran/balita/${deleteItem.id}`, { data: { alasan_hapus: alasanHapus } });
      toast.success(`Data balita ${deleteItem.nama} berhasil dihapus.`);
      queryClient.invalidateQueries({ queryKey: ['sasaran', 'balita'] });
      setDeleteItem(null);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menghapus data.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Komponen Loading Skeleton
  if (isLoading && data.length === 0) {
    return (
      <div className="flex-1 flex flex-col space-y-4">
        <div className="flex justify-between items-center mb-4">
          <Skeleton className="h-10 w-full max-w-sm" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="flex flex-col gap-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-8 rounded-md" />
                <Skeleton className="h-5 w-48" />
              </div>
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-40" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200">

      {/* Header & Search */}
      <div className="p-3 md:p-4 border-b border-slate-200 flex flex-col md:flex-row justify-between gap-3 bg-slate-50/50">
        <div className="flex gap-2 w-full md:max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
            <Input
              placeholder="Cari NIK/Nama Balita/Nama Ortu..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
              className="pl-9 pr-9 bg-white h-9"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => { setSearchTerm(''); setPage(1); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {availablePosyandus.length > 1 && (
            <Button variant="outline" size="sm" onClick={() => setShowFilter(!showFilter)} className="md:hidden shrink-0 h-9 px-3">
              <Filter className="h-4 w-4" />
            </Button>
          )}
        </div>
        
        {((availablePosyandus.length > 1) || canAdd) && (
          <div className={`flex-col sm:flex-row gap-2 w-full md:w-auto ${(!showFilter && !canAdd) ? 'hidden md:flex' : 'flex'}`}>
            {availablePosyandus.length > 1 && (
              <div className={`${showFilter ? 'block' : 'hidden'} md:block w-full sm:w-48`}>
                <Select value={filterPosyandu} onValueChange={(val) => { setFilterPosyandu(val); setPage(1); }}>
                  <SelectTrigger className="h-9 w-full bg-white focus:ring-teal-500">
                    <SelectValue placeholder="Semua Posyandu">
                      {(val) => {
                        if (!val || val === 'all') return 'Semua Posyandu';
                        return availablePosyandus.find(p => String(p.id) === val)?.nama_posyandu || 'Semua Posyandu';
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false} align="start">
                    <SelectItem value="all">Semua Posyandu</SelectItem>
                    {availablePosyandus.map(p => (
                      <SelectItem key={p.id} value={String(p.id)}>{p.nama_posyandu}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {canAdd && (
              <Button onClick={() => handleOpenForm()} size="sm" className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700 text-white shadow-sm h-9">
                <Plus className="h-4 w-4 mr-2" />
                Tambah Balita
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Area Data (Scrollable) */}
      <div className="bg-slate-50 rounded-b-xl">
        {data.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-500">
            <Baby className="h-12 w-12 text-slate-300 mb-3" />
            <p>Data balita tidak ditemukan.</p>
          </div>
        ) : (
          <>
            {/* Tampilan Desktop (Tabel) */}
            <div className={`hidden md:block overflow-x-auto transition-opacity duration-200 ${isFetching ? 'opacity-50 pointer-events-none' : ''}`}>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100 sticky top-0 z-10 shadow-sm border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-slate-700 w-12 text-center">No</th>
                    <th 
                      className="px-4 py-3 font-semibold text-slate-700 cursor-pointer hover:bg-slate-200 transition-colors select-none"
                      onClick={() => handleSort('nama_anak')}
                    >
                      <div className="flex items-center gap-1">NIK / Nama {renderSortIcon("nama_anak")}</div>
                    </th>
                    <th 
                      className="px-4 py-3 font-semibold text-slate-700 w-16 text-center cursor-pointer hover:bg-slate-200 transition-colors select-none"
                      onClick={() => handleSort('jenis_kelamin')}
                    >
                      <div className="flex justify-center items-center gap-1">L/P {renderSortIcon("jenis_kelamin")}</div>
                    </th>
                    <th 
                      className="px-4 py-3 font-semibold text-slate-700 cursor-pointer hover:bg-slate-200 transition-colors select-none"
                      onClick={() => handleSort('tgl_lahir')}
                    >
                      <div className="flex items-center gap-1">Usia {renderSortIcon("tgl_lahir")}</div>
                    </th>
                    <th 
                      className="px-4 py-3 font-semibold text-slate-700 cursor-pointer hover:bg-slate-200 transition-colors select-none"
                      onClick={() => handleSort('nama_ortu')}
                    >
                      <div className="flex items-center gap-1">Orang Tua {renderSortIcon("nama_ortu")}</div>
                    </th>
                    <th className="px-4 py-3 text-center w-32 font-semibold text-slate-700">Aksi</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {data.map((item, index) => (
                    <tr key={item.nik} className="hover:bg-slate-50 border-b border-slate-100 transition-colors">
                      <td className="px-4 py-3 text-center font-medium text-slate-500 align-middle">
                        {(pagination.current - 1) * pagination.perPage + index + 1}
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="font-semibold text-slate-800">{item.nama_anak}</div>
                        <NikDisplay nik={item.nik} className="mt-0.5" />
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <Badge variant="outline" className={item.jenis_kelamin === 'L' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-pink-50 text-pink-700 border-pink-200'}>
                          {item.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="text-sm text-slate-700" title={formatDate(item.tgl_lahir)}>{formatUsia(item.tgl_lahir)}</div>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="text-sm font-medium text-slate-800">{item.nama_ortu}</div>
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <DropdownMenu>
                          <DropdownMenuTrigger className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-slate-100 h-10 w-10 text-slate-500 hover:text-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950">
                            <MoreVertical className="h-4 w-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem onClick={() => handleOpenForm(item.id)} className="cursor-pointer text-slate-700">
                              <FileEdit className="h-4 w-4 mr-2" /> {canAdd ? 'Edit' : 'Identitas'}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setSelectedRiwayat({ id: item.id, nama: item.nama_anak })} className="cursor-pointer text-blue-600">
                              <Activity className="h-4 w-4 mr-2" /> Riwayat
                            </DropdownMenuItem>
                            {canDelete && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleDelete(item.id, item.nama_anak)} className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50">
                                  <Trash2 className="h-4 w-4 mr-2" /> Hapus
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tampilan Mobile (Card) */}
            <div className={`md:hidden flex flex-col gap-3 p-4 transition-opacity duration-200 ${isFetching ? 'opacity-50 pointer-events-none' : ''}`}>
              {data.map((item, index) => (
                <div key={item.nik} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-start justify-between gap-3 relative overflow-hidden">
                  <div className={`absolute top-0 left-0 w-1 h-full ${item.jenis_kelamin === 'L' ? 'bg-blue-400' : 'bg-pink-400'}`}></div>

                  <div className="flex-1 min-w-0 pl-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="bg-slate-100 text-slate-500 text-xs font-semibold px-2 py-0.5 rounded-md shrink-0">
                        #{(pagination.current - 1) * pagination.perPage + index + 1}
                      </span>
                      <h3 className="font-bold text-slate-900 truncate text-base">{item.nama_anak}</h3>
                    </div>
                    <NikDisplay nik={item.nik} className="mb-2" />

                    <div className="text-xs">
                      <span className="text-slate-400">Orang Tua: </span>
                      <span className="font-medium text-slate-700">{item.nama_ortu}</span>
                    </div>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-slate-100 h-10 w-10 shrink-0 text-slate-400 hover:text-slate-600 -mr-2 -mt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950">
                      <MoreVertical className="h-5 w-5" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      <DropdownMenuItem onClick={() => handleOpenForm(item.id)} className="cursor-pointer py-3">
                        <FileEdit className="h-4 w-4 mr-3 text-slate-500" /> {canAdd ? 'Edit Data' : 'Identitas Sasaran'}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setSelectedRiwayat({ id: item.id, nama: item.nama_anak })} className="cursor-pointer py-3 text-blue-600">
                        <Activity className="h-4 w-4 mr-3" /> Riwayat
                      </DropdownMenuItem>
                      {canDelete && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleDelete(item.id, item.nama_anak)} className="cursor-pointer py-3 text-red-600 focus:text-red-600 focus:bg-red-50">
                            <Trash2 className="h-4 w-4 mr-3" /> Hapus Sasaran
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Pagination Footer */}
      {pagination.total > 1 && (
        <div className="border-t border-slate-200 bg-white sticky bottom-0 z-20 rounded-b-xl shadow-[0_-4px_10px_rgba(0,0,0,0.03)]">
          <Pagination
            currentPage={pagination.current}
            totalPages={pagination.total}
            onPageChange={handlePageChange}
            disabled={isLoading}
          />
        </div>
      )}

      {/* Form Slide-over */}
      <BalitaForm
        isOpen={isFormOpen}
        onBukaDataLama={(idLama) => handleOpenForm(idLama)}
        onClose={() => setIsFormOpen(false)}
        onSuccess={handleFormSuccess}
        id={editingId}
        readOnly={!canAdd}
      />

      <RiwayatBalitaDialog
        isOpen={!!selectedRiwayat}
        onClose={() => setSelectedRiwayat(null)}
        id={selectedRiwayat?.id}
        nama={selectedRiwayat?.nama}
      />
      
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteItem} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-rose-600">Hapus Data Balita?</AlertDialogTitle>
            <AlertDialogDescription>
              Data balita <strong>{deleteItem?.nama}</strong> akan dinonaktifkan dan tidak tampil lagi di daftar. Riwayat kunjungannya tetap tersimpan, dan data dapat dipulihkan dengan mendaftarkan ulang NIK yang sama.
            </AlertDialogDescription>
            <PilihAlasanHapus value={alasanHapus} onChange={setAlasanHapus} disabled={isDeleting} />
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction 
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }} 
              disabled={isDeleting || !alasanHapus}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Ya, Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default BalitaList;
