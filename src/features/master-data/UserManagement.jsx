import { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, Loader2, ShieldAlert, Eye, EyeOff, X, Filter } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useDebounce } from 'use-debounce';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { usePosyandu } from '@/hooks/useMasterData';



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
import { pesanErrorApi } from '@/lib/utils';

const userSchema = z.object({
  id: z.number().optional().nullable(),
  nip: z.string().optional().or(z.literal('')),
  nama_lengkap: z.string().min(3, "Nama lengkap minimal 3 karakter"),
  username: z.string().min(4, "Username minimal 4 karakter"),
  password: z.string().optional(),
  role: z.enum(['admin', 'bidan', 'nakes', 'kader', 'petugas_gizi', 'koordinator_imunisasi', 'koordinator_gizi', 'kepala_puskesmas']),
  jenis_kelamin: z.enum(['L', 'P']),
  no_hp: z.string().optional().nullable(),
  alamat_lengkap: z.string().optional().nullable(),
  posyandu_ids: z.array(z.any()).transform(val => val.map(Number)).optional()
}).superRefine((data, ctx) => {
  if (['kader', 'bidan'].includes(data.role) && (!data.posyandu_ids || data.posyandu_ids.length === 0)) {
    ctx.addIssue({
      code: "custom",
      message: "Petugas harus ditugaskan minimal ke 1 Posyandu.",
      path: ["posyandu_ids"],
    });
  }

  if (data.role === 'kader' && data.posyandu_ids && data.posyandu_ids.length > 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Kader hanya boleh ditugaskan maksimal di 1 Posyandu",
      path: ["posyandu_ids"],
    });
  }

  // Jika tambah user baru (tidak ada id), password wajib minimal 6 karakter
  if (!data.id && (!data.password || data.password.length < 6)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Password wajib diisi (minimal 6 karakter)",
      path: ["password"],
    });
  }
  // Jika edit user (ada id) dan password diisi, harus minimal 6 karakter
  else if (data.id && data.password && data.password.length > 0 && data.password.length < 6) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Password minimal 6 karakter",
      path: ["password"],
    });
  }
});

const ROLE_DISPLAY = {
  admin: 'Admin Sistem',
  kepala_puskesmas: 'Kepala Puskesmas',
  koordinator_imunisasi: 'Koordinator Imunisasi',
  koordinator_gizi: 'Koordinator Gizi',
  bidan: 'Bidan Wilayah',
  nakes: 'Nakes',
  petugas_gizi: 'Petugas Gizi',
  kader: 'Kader'
};

const UserManagement = () => {
  const { user: currentUser } = useAuth();
  const { data: posyandus = [] } = usePosyandu();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch] = useDebounce(searchQuery, 500);
  const [filterPosyandu, setFilterPosyandu] = useState('all');
  const [filterRole, setFilterRole] = useState('all');

  // Form State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, id: null, nama: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showFilter, setShowFilter] = useState(false);

  const [page, setPage] = useState(1);

  const { data: userResponse, isLoading } = useQuery({
    queryKey: ['master', 'user', debouncedSearch, page, filterPosyandu, filterRole],
    queryFn: async () => {
      const userRes = await api.get('/master/user', {
        params: { search: debouncedSearch || undefined, page, posyandu_id: filterPosyandu === 'all' ? undefined : filterPosyandu, role: filterRole === 'all' ? undefined : filterRole }
      });
      return userRes.data.data;
    }
  });

  const users = userResponse?.data || [];
  const totalPages = userResponse?.last_page || 1;

  // Reset page ke 1 jika pencarian berubah
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const { register, control, handleSubmit: hookFormSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(userSchema),
    defaultValues: {
      id: null,
      nip: '',
      nama_lengkap: '',
      username: '',
      password: '',
      role: 'kader',
      jenis_kelamin: 'P',
      no_hp: '',
      alamat_lengkap: '',
      posyandu_ids: []
    }
  });

  const handleOpenDialog = (userData = null) => {
    if (userData) {
      setEditingId(userData.id);
      reset({
        id: userData.id,
        nip: userData.nip || '',
        nama_lengkap: userData.nama_lengkap,
        username: userData.username,
        password: '', // Kosongkan saat edit
        role: userData.role,
        jenis_kelamin: userData.jenis_kelamin || 'P',
        no_hp: userData.no_hp || '',
        alamat_lengkap: userData.alamat_lengkap || '',
        posyandu_ids: userData.posyandus ? userData.posyandus.map(p => String(p.id)) : []
      });
    } else {
      setEditingId(null);
      reset({
        id: null,
        nip: '',
        nama_lengkap: '',
        username: '',
        password: '',
        role: 'kader',
        jenis_kelamin: 'P',
        no_hp: '',
        alamat_lengkap: '',
        posyandu_ids: []
      });
    }
    setIsDialogOpen(true);
  };

  const selectedRole = useWatch({ control, name: 'role' });

  // Fungsi manual tidak lagi dibutuhkan karena menggunakan register


  const onSubmit = async (data) => {
    if (!editingId && !data.password) {
      toast.error('Password wajib diisi untuk pengguna baru');
      return;
    }

    try {
      if (editingId) {
        await api.put(`/master/user/${editingId}`, data);
        toast.success('Pengguna berhasil diperbarui');
      } else {
        await api.post('/master/user', data);
        toast.success('Pengguna berhasil ditambahkan');
      }
      setIsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['master', 'user'] });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan Pengguna');
    }
  };

  const confirmDelete = (id, nama) => {
    if (id === currentUser?.id) {
      toast.error('Anda tidak dapat menghapus akun Anda sendiri');
      return;
    }
    setDeleteDialog({ isOpen: true, id, nama });
  };

  const executeDelete = async () => {
    try {
      await api.delete(`/master/user/${deleteDialog.id}`);
      toast.success('Akun berhasil dihapus');
      queryClient.invalidateQueries({ queryKey: ['master', 'user'] });
      setDeleteDialog({ isOpen: false, id: null, nama: '' });
    } catch (error) {
      toast.error(pesanErrorApi(error, 'Gagal menghapus pengguna'));
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full p-4 md:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Manajemen Pengguna
          </h1>
          <p className="text-sm text-slate-500 mt-1 hidden md:block">Kelola hak akses dan akun pengguna sistem.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-visible">
        <div className="p-3 md:p-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-slate-50/50 rounded-t-xl">
          <div className="flex gap-2 w-full md:max-w-md">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Cari nama atau username..."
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
            <Button variant="outline" size="sm" onClick={() => setShowFilter(!showFilter)} className="md:hidden shrink-0 h-9 px-3 border-slate-200 bg-white">
              <Filter className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <div className={`flex-col sm:flex-row gap-2 w-full sm:w-auto ${showFilter ? 'flex' : 'hidden md:flex'}`}>
              {posyandus.length > 0 && (
                <div className="w-full sm:w-48">
                  <Select value={filterPosyandu} onValueChange={(val) => { setFilterPosyandu(val); setPage(1); }}>
                    <SelectTrigger className="h-9 w-full bg-white focus:ring-teal-500">
                      <SelectValue placeholder="Semua Posyandu">
                        {(val) => {
                          if (!val || val === 'all') return 'Semua Posyandu';
                          return posyandus.find(p => String(p.id) === val)?.nama_posyandu || 'Semua Posyandu';
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent alignItemWithTrigger={false} align="start">
                      <SelectItem value="all">Semua Posyandu</SelectItem>
                      {posyandus.map(p => (
                        <SelectItem key={p.id} value={String(p.id)}>{p.nama_posyandu}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="w-full sm:w-48">
                <Select value={filterRole} onValueChange={(val) => { setFilterRole(val); setPage(1); }}>
                  <SelectTrigger className="h-9 w-full bg-white focus:ring-teal-500">
                    <SelectValue placeholder="Semua Peran">
                      {(val) => {
                        if (!val || val === 'all') return 'Semua Peran';
                        return ROLE_DISPLAY[val] || 'Semua Peran';
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false} align="start">
                    <SelectItem value="all">Semua Peran</SelectItem>
                    <SelectItem value="admin">Admin Sistem</SelectItem>
                    <SelectItem value="kepala_puskesmas">Kepala Puskesmas</SelectItem>
                    <SelectItem value="koordinator_imunisasi">Koordinator Imunisasi</SelectItem>
                    <SelectItem value="koordinator_gizi">Koordinator Gizi</SelectItem>
                    <SelectItem value="bidan">Bidan Wilayah</SelectItem>
                    <SelectItem value="nakes">Nakes Lainnya</SelectItem>
                    <SelectItem value="petugas_gizi">Petugas Gizi</SelectItem>
                    <SelectItem value="kader">Kader</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={() => handleOpenDialog()} size="sm" className="bg-teal-600 hover:bg-teal-700 h-9 w-full sm:w-auto shadow-sm text-white">
              <Plus className="h-4 w-4 mr-2" />
              Pengguna Baru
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
                    <th className="px-4 py-3 font-semibold text-slate-700">Nama Lengkap</th>
                    <th className="px-4 py-3 font-semibold text-slate-700">Username</th>
                    <th className="px-4 py-3 font-semibold text-slate-700">Peran (Role)</th>
                    <th className="px-4 py-3 font-semibold text-slate-700">Wilayah Penugasan</th>
                    <th className="px-4 py-3 font-semibold text-slate-700 text-center w-32">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan="6" className="px-4 py-8 text-center text-slate-500">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                        Memuat data...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-4 py-8 text-center text-slate-500">
                        Tidak ada pengguna ditemukan.
                      </td>
                    </tr>
                  ) : (
                    users.map((u, index) => (
                      <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-600 text-center font-medium">{(userResponse?.from || 1) + index}</td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {u.nama_lengkap}
                          {u.nip && <div className="text-xs text-slate-500 font-normal mt-0.5">NIP: {u.nip}</div>}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{u.username}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {ROLE_DISPLAY[u.role] || u.role}
                        </td>
                        <td className="px-4 py-3 text-slate-600 text-xs">
                          {['bidan', 'kader'].includes(u.role) ? (
                            u.posyandus && u.posyandus.length > 0 ? (
                              u.posyandus.length === 1 ? (
                                <span>{u.posyandus[0].nama_posyandu}</span>
                              ) : (
                                <ul className="list-disc pl-4">
                                  {u.posyandus.map(p => <li key={p.id}>{p.nama_posyandu}</li>)}
                                </ul>
                              )
                            ) : '-'
                          ) : '-'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(u)} className="text-teal-600 hover:bg-teal-50">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => confirmDelete(u.id, u.nama_lengkap)} className="text-red-500 hover:bg-red-50" disabled={u.id === currentUser?.id}>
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
              {users.length > 0 && users.map((u, index) => (
                <div key={u.id} className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm flex flex-col gap-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-slate-100 text-slate-500 text-xs font-semibold px-2 py-0.5 rounded-md shrink-0">
                          #{(userResponse?.from || 1) + index}
                        </span>
                        <h3 className="font-semibold text-slate-900">{u.nama_lengkap}</h3>
                      </div>
                      <p className="text-sm text-slate-500">@{u.username} {u.nip ? `• NIP: ${u.nip}` : ''}</p>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 mt-2 grid grid-cols-[75px_10px_1fr] gap-y-1.5">
                    <strong className="text-slate-800">Peran</strong>
                    <span className="text-slate-800 text-center">:</span>
                    <span className="text-slate-600 font-medium">
                      {ROLE_DISPLAY[u.role] || u.role}
                    </span>

                    {['bidan', 'kader'].includes(u.role) && (
                      <>
                        <strong className="text-slate-800">Penugasan</strong>
                        <span className="text-slate-800 text-center">:</span>
                        <div className="leading-tight pt-0.5">
                          {u.posyandus && u.posyandus.length > 0 ? (
                            <span className="text-slate-600">{u.posyandus.map(p => p.nama_posyandu).join(', ')}</span>
                          ) : '-'}
                        </div>
                      </>
                    )}
                  </div>
                  <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-slate-100">
                    <Button variant="outline" size="sm" onClick={() => handleOpenDialog(u)} className="text-teal-600 h-8">
                      <Edit className="h-4 w-4 mr-1" /> Edit
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => confirmDelete(u.id, u.nama_lengkap)} className="text-red-500 h-8 hover:bg-red-50 hover:text-red-600" disabled={u.id === currentUser?.id}>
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
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-6">
          <DialogHeader>
            <DialogTitle className="text-xl text-teal-700">{editingId ? 'Edit Data Pengguna' : 'Tambah Pengguna Baru'}</DialogTitle>
            <DialogDescription className="hidden md:block">
              {editingId ? 'Kosongkan kata sandi jika tidak ingin mengubahnya.' : 'Lengkapi informasi pengguna baru di bawah ini.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto pr-2 py-4 space-y-4">
            <form onSubmit={hookFormSubmit(onSubmit)} className="space-y-4">

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nama Lengkap<span className="text-red-500">*</span></Label>
                  <Input {...register('nama_lengkap')} />
                  {errors.nama_lengkap && <p className="text-xs text-red-500">{errors.nama_lengkap.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label>Username<span className="text-red-500">*</span></Label>
                  <Input {...register('username')} />
                  {errors.username && <p className="text-xs text-red-500">{errors.username.message}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Password{editingId ? ' (Opsional)' : <span className="text-red-500">*</span>}</Label>
                  {editingId && (
                    <p className="text-xs text-slate-500">Mengisi password baru akan mengeluarkan pengguna ini dari semua perangkat.</p>
                  )}
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      {...register('password')}
                      className={`pr-10 [&::-ms-reveal]:hidden [&::-webkit-reveal]:hidden ${errors.password ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-teal-600 focus:outline-none"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs text-red-500">{errors.password.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label>No. HP (Opsional)</Label>
                  <Input type="tel" {...register('no_hp')} />
                  {errors.no_hp && <p className="text-xs text-red-500">{errors.no_hp.message}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label>NIP (Opsional)</Label>
                <Input {...register('nip')} placeholder="Kosongkan jika bukan ASN" />
                {errors.nip && <p className="text-xs text-red-500">{errors.nip.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Alamat Lengkap (Opsional)</Label>
                <textarea
                  className="flex w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-[60px]"
                  {...register('alamat_lengkap')}
                />
                {errors.alamat_lengkap && <p className="text-xs text-red-500">{errors.alamat_lengkap.message}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Jenis Kelamin</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    {...register('jenis_kelamin')}
                  >
                    <option value="P">Perempuan</option>
                    <option value="L">Laki-laki</option>
                  </select>
                  {errors.jenis_kelamin && <p className="text-xs text-red-500">{errors.jenis_kelamin.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label>Peran / Jabatan<span className="text-red-500">*</span></Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100 disabled:text-slate-500"
                    disabled={!!editingId && editingId === currentUser?.id}
                    {...register('role')}
                  >
                    {Object.entries(ROLE_DISPLAY).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                  {!!editingId && editingId === currentUser?.id && (
                    <p className="text-xs text-slate-500">Peran akun Anda sendiri tidak dapat diubah.</p>
                  )}
                  {errors.role && <p className="text-xs text-red-500">{errors.role.message}</p>}
                </div>
              </div>

              {['kader', 'bidan'].includes(selectedRole) && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <Label>Penugasan Posyandu<span className="text-red-500">*</span></Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 mt-2">
                    {posyandus.map(p => (
                      <label key={p.id} className="flex items-start space-x-2 bg-slate-50 p-2 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-100">
                        <input
                          type="checkbox"
                          value={String(p.id)}
                          className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
                          {...register('posyandu_ids')}
                        />
                        <span className="text-sm leading-tight">{p.nama_posyandu}</span>
                      </label>
                    ))}
                  </div>
                  {errors.posyandu_ids && <p className="text-xs text-red-500">{errors.posyandu_ids.message}</p>}
                </div>
              )}

              {selectedRole === 'admin' && (
                <div className="bg-red-50 text-red-700 p-3 rounded-md flex items-start gap-2 mt-4 text-sm">
                  <ShieldAlert className="h-5 w-5 shrink-0" />
                  <p><strong>Peringatan!</strong> Akun Admin memiliki akses bebas ke seluruh data Posyandu dan fitur ekspor Kemenkes. Berikan peran ini hanya kepada pihak yang berwenang.</p>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-4 border-t border-slate-100 mt-6">
                <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setIsDialogOpen(false)}>Batal</Button>
                <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700">
                  {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  Simpan Pengguna
                </Button>
              </div>
            </form>
          </div>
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
              Hapus akun <strong>{deleteDialog.nama}</strong>? Tindakan ini menonaktifkan login mereka.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 mt-6 pt-4 border-t border-slate-100">
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setDeleteDialog({ isOpen: false, id: null, nama: '' })}>Batal</Button>
            <Button variant="destructive" className="w-full sm:w-auto" onClick={executeDelete}>Hapus Akun</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserManagement;
