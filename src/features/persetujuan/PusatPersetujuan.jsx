import { useState, useMemo, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  Loader2
} from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { ringkasHasilMassal, pesanGagalMassal } from '@/lib/utils';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';
import { id as localeID } from 'date-fns/locale';

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Users } from 'lucide-react';
import { Pagination } from "@/components/ui/pagination";

const PusatPersetujuan = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('menunggu');
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [alasanPenolakan, setAlasanPenolakan] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingId, setSubmittingId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [isBulkAction, setIsBulkAction] = useState(false);

  // Fetch Jadwal Posyandu
  const { data: posyanduRes, isLoading: loadingPosyandu } = useQuery({
    queryKey: ['jadwal-posyandu'],
    queryFn: () => api.get('/jadwal-posyandu').then(res => res.data.data),
  });

  // Fetch Jadwal MPASI
  const { data: mpasiRes, isLoading: loadingMpasi } = useQuery({
    queryKey: ['jadwal-mpasi'],
    queryFn: () => api.get('/jadwal-mpasi').then(res => res.data.data),
  });

  const isLoading = loadingPosyandu || loadingMpasi;

  const combinedData = useMemo(() => {
    if (!posyanduRes || !mpasiRes || !Array.isArray(posyanduRes) || !Array.isArray(mpasiRes)) return [];

    // Jadwal tanpa petugas TETAP ditampilkan (sebelumnya disaring): ia tidak bisa disetujui (aturan
    // BE) tetapi harus bisa ditolak, karena jadwal "menunggu" memblokir jadwal baru posyandu itu di
    // bulan yang sama. Bisa muncul dari pembuatan jadwal multi-posyandu atau petugas yang dihapus.
    const posyandus = posyanduRes
      .map(j => {
        let combinedPos = [...(j.petugas || [])];
        if (j.posyandu?.users) {
          const bidan = j.posyandu.users.filter(u => u.role === 'bidan');
          const existingIds = new Set(combinedPos.map(p => p.id));
          const newBidan = bidan.filter(b => !existingIds.has(b.id));
          combinedPos = [...newBidan, ...combinedPos];
        }
        return {
          ...j,
          tipe: 'posyandu',
          nama_lokasi: j.posyandu?.nama_posyandu,
          tanggal: j.tanggal_sesi,
          tanpa_petugas: !(j.petugas?.length),
          petugas_names: combinedPos.length > 0 ? combinedPos.map(p => p.nama_lengkap).join(', ') : '-',
        };
      });

    const mpasis = mpasiRes
      .map(j => ({
        ...j,
        tipe: 'mpasi',
        nama_lokasi: j.jadwal_posyandu?.posyandu?.nama_posyandu,
        tanggal: j.jadwal_posyandu?.tanggal_sesi,
        // Jadwal MPASI tidak punya status sesi sendiri; status ikut sesi Posyandu induknya.
        status: j.jadwal_posyandu?.status,
        tanpa_petugas: !(j.petugas?.length),
        petugas_names: (j.petugas || []).map(p => p.nama_lengkap).join(', ') || '-',
      }));

    const all = [...posyandus, ...mpasis];

    return all.sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));
  }, [posyanduRes, mpasiRes]);

  const renderPetugas = (namesString) => {
    if (!namesString || namesString === '-') return <span className="text-slate-400 italic">Belum ada petugas</span>;
    const names = namesString.split(', ');
    if (names.length <= 2) return namesString;

    return (
      <div className="flex items-center flex-wrap gap-y-1">
        <span>{names[0]}, {names[1]}</span>
        <Popover>
          <PopoverTrigger className="text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 px-1.5 py-0.5 rounded transition-colors ml-1 shadow-sm">
            +{names.length - 2} lainnya
          </PopoverTrigger>
          <PopoverContent className="w-64 p-3 shadow-md" align="start">
            <div className="space-y-2">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <Users className="w-4 h-4 text-teal-600" />
                <h4 className="font-semibold text-sm text-slate-800">Daftar Petugas</h4>
              </div>
              <ul className="text-sm space-y-1.5 text-slate-600 max-h-[200px] overflow-y-auto pr-2">
                {names.map((name, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-400 mt-1.5 shrink-0" />
                    <span>{name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    );
  };

  const filteredData = useMemo(() => {
    const filtered = combinedData.filter(item => item.status_acc === activeTab);
    if (activeTab === 'menunggu') {
      return filtered.sort((a, b) => {
        const dateA = new Date(a.tanggal);
        const dateB = new Date(b.tanggal);
        if (dateA.getTime() !== dateB.getTime()) return dateA - dateB;

        const groupA = a.tipe === 'posyandu' ? a.id : a.jadwal_posyandu_id;
        const groupB = b.tipe === 'posyandu' ? b.id : b.jadwal_posyandu_id;
        if (groupA !== groupB) return groupA - groupB;

        if (a.tipe !== b.tipe) return a.tipe === 'posyandu' ? -1 : 1;
        return 0;
      });
    }
    return filtered.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  }, [combinedData, activeTab]);

  const [page, setPage] = useState(1);
  const itemsPerPage = 15;

  // Reset selection when tab changes
  useEffect(() => {
    setSelectedIds([]);
    setPage(1);
  }, [activeTab]);

  // Pilihan hanya untuk item yang terlihat: pindah halaman mengosongkan pilihan agar tidak ada
  // jadwal di halaman lain yang ikut tersetujui tanpa terlihat.
  useEffect(() => {
    setSelectedIds([]);
  }, [page]);

  const totalPages = Math.ceil(filteredData.length / itemsPerPage) || 1;
  const paginatedData = useMemo(() => {
    const start = (page - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, page]);

  const uniqueIdOf = (item) => `${item.tipe}-${item.id}`;

  // Desktop memilih item di halaman aktif; mobile menampilkan (dan memilih) semua item.
  const isAllSelected = (items) => items.length > 0 && items.every(item => selectedIds.includes(uniqueIdOf(item)));

  const handleSelectAll = (items) => (e) => {
    const ids = items.map(uniqueIdOf);
    if (e.target.checked) {
      setSelectedIds(prev => [...new Set([...prev, ...ids])]);
    } else {
      setSelectedIds(prev => prev.filter(id => !ids.includes(id)));
    }
  };

  const labelOf = (uniqueId) => {
    const item = combinedData.find(i => uniqueIdOf(i) === uniqueId);
    if (!item) return uniqueId;
    const tanggal = item.tanggal ? format(parseISO(item.tanggal), 'dd MMM yyyy', { locale: localeID }) : '';
    return `${item.tipe === 'posyandu' ? 'Posyandu' : 'MPASI'} ${item.nama_lokasi ?? ''} ${tanggal}`.trim();
  };

  // Request per jadwal (tanpa endpoint batch): laporkan yang gagal beserta pesan server, dan
  // biarkan yang gagal tetap terpilih agar bisa langsung diulang.
  const prosesMassal = async (payload, kataKerja) => {
    const ids = [...selectedIds];
    const results = await Promise.allSettled(ids.map(uniqueId => {
      const [tipe, id] = uniqueId.split('-');
      const endpoint = tipe === 'posyandu' ? `/jadwal-posyandu/${id}/approve` : `/jadwal-mpasi/${id}/approve`;
      return api.patch(endpoint, payload);
    }));
    const { jumlahBerhasil, gagal } = ringkasHasilMassal(results, ids.map(labelOf));

    if (jumlahBerhasil > 0) toast.success(`${jumlahBerhasil} jadwal berhasil ${kataKerja}`);
    if (gagal.length > 0) {
      toast.error(`${gagal.length} jadwal gagal ${kataKerja}. ${pesanGagalMassal(gagal)}`, { duration: 10000 });
    }
    setSelectedIds(gagal.map(g => ids[g.index]));
    queryClient.invalidateQueries({ queryKey: ['jadwal-posyandu'] });
    queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] });
    return gagal.length === 0;
  };

  const handleSelectRow = (uniqueId) => {
    setSelectedIds(prev => {
      if (prev.includes(uniqueId)) {
        return prev.filter(id => id !== uniqueId);
      } else {
        return [...prev, uniqueId];
      }
    });
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    setIsSubmitting(true);

    try {
      await prosesMassal({ status_acc: 'disetujui' }, 'disetujui');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openBulkRejectModal = () => {
    if (selectedIds.length === 0) return;
    setIsBulkAction(true);
    setAlasanPenolakan('');
    setRejectModalOpen(true);
  };

  const handleApprove = async (item) => {
    setSubmittingId(`${item.tipe}-${item.id}`);
    try {
      const endpoint = item.tipe === 'posyandu' ? `/jadwal-posyandu/${item.id}/approve` : `/jadwal-mpasi/${item.id}/approve`;

      await api.patch(endpoint, {
        status_acc: 'disetujui'
      });

      toast.success(`${item.tipe === 'posyandu' ? 'Jadwal Posyandu' : 'Jadwal MPASI'} berhasil disetujui`);
      queryClient.invalidateQueries({ queryKey: ['jadwal-posyandu'] });
      queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menyetujui jadwal');
    } finally {
      setSubmittingId(null);
    }
  };

  const openRejectModal = (item) => {
    setSelectedItem(item);
    setIsBulkAction(false);
    setAlasanPenolakan('');
    setRejectModalOpen(true);
  };

  const handleReject = async () => {
    if (!alasanPenolakan.trim()) {
      toast.error('Alasan penolakan wajib diisi');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isBulkAction) {
        await prosesMassal({ status_acc: 'ditolak', alasan_penolakan: alasanPenolakan }, 'ditolak');
      } else {
        const endpoint = selectedItem.tipe === 'posyandu' ? `/jadwal-posyandu/${selectedItem.id}/approve` : `/jadwal-mpasi/${selectedItem.id}/approve`;
        await api.patch(endpoint, {
          status_acc: 'ditolak',
          alasan_penolakan: alasanPenolakan
        });
        toast.success(`${selectedItem.tipe === 'posyandu' ? 'Jadwal Posyandu' : 'Jadwal MPASI'} berhasil ditolak`);
      }

      setRejectModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['jadwal-posyandu'] });
      queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menolak jadwal');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full p-4 md:p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Pusat Persetujuan</h1>
        <p className="hidden md:block text-sm text-slate-500 mt-1">Kelola dan tinjau semua pengajuan jadwal operasional posyandu.</p>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-slate-200">
        <button
          onClick={() => setActiveTab('menunggu')}
          className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors relative whitespace-nowrap ${activeTab === 'menunggu' ? 'border-teal-600 text-teal-600' : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'}`}
        >
          Menunggu Persetujuan
          {combinedData.filter(i => i.status_acc === 'menunggu').length > 0 && (
            <span className="ml-2 inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold h-4 min-w-4 px-1 rounded-full">
              {combinedData.filter(i => i.status_acc === 'menunggu').length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('disetujui')}
          className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'disetujui' ? 'border-teal-600 text-teal-600' : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'}`}
        >
          Riwayat Disetujui
        </button>
        <button
          onClick={() => setActiveTab('ditolak')}
          className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === 'ditolak' ? 'border-teal-600 text-teal-600' : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'}`}
        >
          Riwayat Ditolak
        </button>
      </div>

      {/* Bulk Action Bar */}
      {activeTab === 'menunggu' && selectedIds.length > 0 && (
        <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 md:p-4 flex flex-col md:flex-row md:items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-4 duration-300 gap-3 md:gap-0">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-bold shrink-0">
              {selectedIds.length}
            </span>
            <span className="font-medium text-teal-900">Jadwal Terpilih</span>
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 md:flex-none text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
              onClick={openBulkRejectModal}
              disabled={isSubmitting}
            >
              <XCircle className="w-4 h-4 mr-1 md:mr-2 shrink-0" />
              <span className="hidden md:inline">Tolak Semua</span>
              <span className="md:hidden">Tolak</span>
            </Button>
            <Button
              size="sm"
              className="flex-1 md:flex-none bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
              onClick={handleBulkApprove}
              disabled={isSubmitting}
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 mr-1 md:mr-2 animate-spin shrink-0" /> : <CheckCircle2 className="w-4 h-4 mr-1 md:mr-2 shrink-0" />}
              <span className="hidden md:inline">Setujui Semua</span>
              <span className="md:hidden">Setujui</span>
            </Button>
          </div>
        </div>
      )}

      {/* Mobile Card Layout (visible only on small screens) */}
      <div className="md:hidden space-y-4">
        {activeTab === 'menunggu' && filteredData.length > 0 && (
          <div className="flex items-center gap-3 p-4 bg-white border border-slate-200 rounded-xl shadow-sm mb-2">
            <input
              type="checkbox"
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer h-5 w-5"
              checked={isAllSelected(filteredData)}
              onChange={handleSelectAll(filteredData)}
            />
            <span className="text-sm font-medium text-slate-700">Pilih Semua ({filteredData.length})</span>
          </div>
        )}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center p-8 text-slate-500 bg-white rounded-xl border border-slate-200">
            <Loader2 className="h-6 w-6 animate-spin text-teal-600 mb-2" />
            <p>Memuat data...</p>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-slate-500 bg-white rounded-xl border border-slate-200">
            <CheckCircle2 className="h-10 w-10 text-slate-300 mb-2" />
            <p>Tidak ada jadwal {activeTab} saat ini.</p>
          </div>
        ) : (
          filteredData.map((item) => (
            <div key={`mobile-${item.tipe}-${item.id}`} className={`p-4 rounded-xl border shadow-sm flex flex-col gap-3 transition-colors ${selectedIds.includes(`${item.tipe}-${item.id}`) ? 'bg-teal-50 border-teal-200' : 'bg-white border-slate-200'}`}>
              {/* Header: Jenis Jadwal, Checkbox (if menunggu) */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  {activeTab === 'menunggu' && (
                    <input
                      type="checkbox"
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer h-5 w-5"
                      checked={selectedIds.includes(`${item.tipe}-${item.id}`)}
                      onChange={() => handleSelectRow(`${item.tipe}-${item.id}`)}
                    />
                  )}
                  <span className={`font-semibold text-sm ${item.tipe === 'posyandu' ? 'text-indigo-700' : 'text-orange-700'}`}>
                    {item.tipe === 'posyandu' ? 'Posyandu' : 'MPASI'}
                  </span>
                </div>
                <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded-full whitespace-nowrap">
                  {item.tanggal ? format(parseISO(item.tanggal), 'dd MMM yyyy', { locale: localeID }) : '-'}
                </span>
              </div>

              {/* Body */}
              <div className="space-y-2 text-sm">
                <div className="flex flex-col">
                  <span className="text-xs text-slate-500">Lokasi Posyandu</span>
                  <span className="font-medium text-slate-700">{item.nama_lokasi || '-'}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs text-slate-500">Petugas</span>
                  <span className="text-slate-700 pt-0.5">{renderPetugas(item.petugas_names)}{item.tanpa_petugas && (
                    <span className="ml-1 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">Belum ada petugas</span>
                  )}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs text-slate-500">Status Sesi</span>
                  <span className="pt-0.5">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${item.status === 'terjadwal' ? 'bg-slate-100 text-slate-700' :
                      item.status === 'aktif' ? 'bg-emerald-100 text-emerald-700' :
                        item.status === 'selesai' ? 'bg-blue-100 text-blue-700' :
                          'bg-slate-100 text-slate-700'
                      }`}>
                      {item.status ? (item.status.charAt(0).toUpperCase() + item.status.slice(1)) : 'Terjadwal'}
                    </span>
                  </span>
                </div>
                {activeTab === 'ditolak' && (
                  <div className="flex flex-col">
                    <span className="text-xs text-red-500 font-medium">Alasan Penolakan</span>
                    <span className="text-red-700 bg-red-50 p-2 rounded-md mt-1">{item.alasan_penolakan || '-'}</span>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              {activeTab === 'menunggu' && (
                <div className="flex items-center gap-2 pt-3 border-t border-slate-100 mt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 h-9"
                    onClick={() => openRejectModal(item)}
                  >
                    Tolak
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm h-9"
                    onClick={() => handleApprove(item)}
                    disabled={item.tanpa_petugas || submittingId === `${item.tipe}-${item.id}` || isSubmitting}
                    title={item.tanpa_petugas ? 'Belum ada petugas: jadwal tidak dapat disetujui, tetapi bisa ditolak.' : undefined}
                  >
                    {submittingId === `${item.tipe}-${item.id}` && (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin shrink-0" />
                    )}
                    Setujui
                  </Button>
                </div>
              )}
              {activeTab === 'disetujui' && (
                <div className="flex items-center pt-3 border-t border-slate-100 mt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-amber-600 border-amber-200 hover:bg-amber-50 hover:text-amber-700 h-9 disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={() => openRejectModal(item)}
                    disabled={item.status && item.status !== 'terjadwal'}
                  >
                    <XCircle className="h-4 w-4 mr-1.5 shrink-0" /> {item.status && item.status !== 'terjadwal' ? 'Sesi Sudah Berjalan' : 'Batalkan Persetujuan'}
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Desktop Table Content (hidden on mobile) */}
      <div className="hidden md:block bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-medium sticky top-0 z-10 shadow-sm border-b border-slate-200">
              <tr>
                {activeTab === 'menunggu' && (
                  <th className="px-4 py-3 w-12 text-center">
                    <input
                      type="checkbox"
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                      checked={isAllSelected(paginatedData)}
                      onChange={handleSelectAll(paginatedData)}
                    />
                  </th>
                )}
                <th className="px-4 py-3 w-16 text-center">No.</th>
                <th className="px-4 py-3">Jenis Jadwal</th>
                <th className="px-4 py-3">Tanggal Sesi</th>
                <th className="px-4 py-3">Lokasi Posyandu</th>
                <th className="px-4 py-3">Petugas</th>
                <th className="px-4 py-3 text-center">Status Sesi</th>
                {activeTab === 'ditolak' && <th className="px-4 py-3 w-1/3">Alasan Penolakan</th>}
                {(activeTab === 'menunggu' || activeTab === 'disetujui') && <th className="px-4 py-3 text-center w-32">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={activeTab === 'menunggu' ? 8 : 7} className="px-4 py-8 text-center text-slate-500">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-teal-600 mb-2" />
                    <p>Memuat data...</p>
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={activeTab === 'menunggu' ? 8 : 7} className="px-4 py-8 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center">
                      <CheckCircle2 className="h-10 w-10 text-slate-300 mb-2" />
                      <p>Tidak ada jadwal {activeTab} saat ini.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedData.map((item, index) => (
                  <tr key={`${item.tipe}-${item.id}`} className={`transition-colors ${selectedIds.includes(`${item.tipe}-${item.id}`) ? 'bg-teal-50/50' : 'hover:bg-slate-50'}`}>
                    {activeTab === 'menunggu' && (
                      <td className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                          checked={selectedIds.includes(`${item.tipe}-${item.id}`)}
                          onChange={() => handleSelectRow(`${item.tipe}-${item.id}`)}
                        />
                      </td>
                    )}
                    <td className="px-4 py-3 text-center text-slate-500 font-medium">
                      {(page - 1) * itemsPerPage + index + 1}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-medium ${item.tipe === 'posyandu' ? 'text-indigo-700' : 'text-orange-700'}`}>
                        {item.tipe === 'posyandu' ? 'Posyandu' : 'MPASI'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700 whitespace-nowrap">
                      {item.tanggal ? format(parseISO(item.tanggal), 'dd MMM yyyy', { locale: localeID }) : '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {item.nama_lokasi || '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {renderPetugas(item.petugas_names)}
                      {item.tanpa_petugas && (
                    <span className="ml-1 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">Belum ada petugas</span>
                  )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${item.status === 'terjadwal' ? 'bg-slate-100 text-slate-700' :
                        item.status === 'aktif' ? 'bg-emerald-100 text-emerald-700' :
                          item.status === 'selesai' ? 'bg-blue-100 text-blue-700' :
                            'bg-slate-100 text-slate-700'
                        }`}>
                        {item.status ? (item.status.charAt(0).toUpperCase() + item.status.slice(1)) : 'Terjadwal'}
                      </span>
                    </td>
                    {activeTab === 'ditolak' && (
                      <td className="px-4 py-3 text-red-600 text-xs max-w-xs break-words">
                        {item.alasan_penolakan || '-'}
                      </td>
                    )}
                    {activeTab === 'menunggu' && (
                      <td className="px-4 py-3 text-center">
                        <div className="flex justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors h-8 px-2"
                            onClick={() => openRejectModal(item)}
                            title="Tolak Persetujuan"
                          >
                            <XCircle className="h-4 w-4 mr-1.5" /> Tolak
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700 transition-colors h-8 px-2"
                            onClick={() => handleApprove(item)}
                            disabled={item.tanpa_petugas || submittingId === `${item.tipe}-${item.id}` || isSubmitting}
                            title={item.tanpa_petugas ? 'Belum ada petugas: jadwal tidak dapat disetujui, tetapi bisa ditolak.' : 'Setujui Persetujuan'}
                          >
                            {submittingId === `${item.tipe}-${item.id}` ? (
                              <Loader2 className="h-4 w-4 mr-1.5 animate-spin shrink-0" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4 mr-1.5 shrink-0" />
                            )}
                            Setuju
                          </Button>
                        </div>
                      </td>
                    )}
                    {activeTab === 'disetujui' && (
                      <td className="px-4 py-3 text-center">
                        <div className="flex justify-center">
                          <Button
                            variant="outline"
                            size="icon"
                            className="text-amber-600 border-amber-200 hover:bg-amber-50 hover:text-amber-700 h-8 w-8 disabled:opacity-50 disabled:cursor-not-allowed"
                            onClick={() => openRejectModal(item)}
                            disabled={item.status && item.status !== 'terjadwal'}
                            title={item.status && item.status !== 'terjadwal' ? "Tidak dapat dibatalkan (sesi sudah berjalan)" : "Batalkan Persetujuan (Tolak)"}
                          >
                            <XCircle className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="border-t border-slate-200 bg-white sticky bottom-0 z-20 rounded-b-xl shadow-[0_-4px_10px_rgba(0,0,0,0.03)]">
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={(newPage) => setPage(newPage)}
            />
          </div>
        )}
      </div>

      {/* Reject Modal */}
      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak Jadwal</DialogTitle>
            <DialogDescription>
              Silakan berikan alasan mengapa jadwal ini ditolak. Alasan akan terlihat oleh pengaju jadwal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Alasan Penolakan <span className="text-red-500">*</span></Label>
              <Input
                value={alasanPenolakan}
                onChange={(e) => setAlasanPenolakan(e.target.value)}
                placeholder="Contoh: Tanggal bertabrakan dengan kegiatan desa..."
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setRejectModalOpen(false)}>Batal</Button>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={isSubmitting || !alasanPenolakan.trim()}
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                Konfirmasi Tolak
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PusatPersetujuan;
