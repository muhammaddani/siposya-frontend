import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import api from '@/lib/axios';
import { toast } from 'sonner';
import { Search, Clock, FileText, Loader2, Calendar, Filter, ChevronDown, ChevronUp, X } from 'lucide-react';
import { formatDateTime } from "@/lib/utils";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

// Kolom boolean di DB (migrasi). 1/0 hanya dibaca Ya/Tidak untuk kolom ini; kolom lain
// (posyandu_id, kader_*_id, kehamilan_ke, anak_ke, ...) bisa bernilai 1/0 sungguhan.
// Sebagian kolom balita (imd, kia_bayi_kecil, punya_buku_kia) tidak di-cast boolean di model,
// sehingga terekam sebagai 1/0.
const KOLOM_BOOLEAN = new Set([
  'asi', 'asi_eksklusif', 'checklist_perkembangan_lengkap', 'dapat_intervensi', 'edukasi', 'imd',
  'imunisasi', 'kelas_ibu_balita', 'kia_bayi_kecil', 'mbg', 'mengikuti_kelas_ibu_hamil', 'menyusui',
  'mpasi_buah_sayur_lain', 'mpasi_buah_sayur_vita', 'mpasi_daging_unggas', 'mpasi_kacang',
  'mpasi_mbs_prohe', 'mpasi_sereal', 'mpasi_susu', 'mpasi_telur', 'mt_bumil_kek', 'mt_pangan_lokal',
  'obat_cacing', 'pemberian_vit_a', 'punya_buku_kia', 'rujuk', 'vit_a',
]);

const formatValue = (val, key) => {
  if (val === null || val === undefined || val === '') return '(Kosong)';
  if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak';
  if (KOLOM_BOOLEAN.has(key)) {
    if (val === 1 || val === '1') return 'Ya';
    if (val === 0 || val === '0') return 'Tidak';
  }

  if (Array.isArray(val)) return val.join(', ');
  if (typeof val === 'object') {
    try {
      return JSON.stringify(val);
    } catch {
      return '(Objek Kompleks)';
    }
  }

  const strVal = String(val);
  if (strVal.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z$/)) {
    const d = new Date(strVal);
    if (d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0) {
      return d.toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' });
    }
    return d.toLocaleString('id-ID', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  if (strVal.match(/^\d{4}-\d{2}-\d{2}$/)) {
    return new Date(strVal).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  return strVal;
};

const DataDiffViewer = ({ oldData, newData }) => {
  const allKeys = new Set([...Object.keys(oldData || {}), ...Object.keys(newData || {})]);
  const diffs = [];

  allKeys.forEach(key => {
    const oldVal = oldData?.[key];
    const newVal = newData?.[key];
    if (oldVal === newVal) return;
    diffs.push({ key, old: oldVal, new: newVal });
  });

  if (diffs.length === 0) return <p className="text-xs text-slate-500 italic">Tidak ada perubahan detail atribut.</p>;

  return (
    <div>
      <h4 className="font-semibold text-slate-800 text-xs uppercase mb-3">Detail Perubahan Data</h4>
      <ul className="space-y-2.5 text-sm">
        {diffs.map(diff => {
          const oldValText = formatValue(diff.old, diff.key);
          const newValText = diff.new === null || diff.new === undefined || diff.new === '' ? '(Dikosongkan)' : formatValue(diff.new, diff.key);

          const keyLabels = {
            // Pengguna & Master Data
            'penugasan_posyandu': 'Wilayah Penugasan (Posyandu)',

            // Meta & Waktu
            'tgl_kunjungan': 'Tanggal Sesi/Kunjungan',
            'tanggal_kunjungan': 'Tanggal Sesi/Kunjungan',
            'tanggal_anc': 'Tanggal ANC',
            'jenis_kunjungan': 'Jenis Kunjungan',
            'status_pelayanan': 'Status Pelayanan',

            // Antropometri & Fisik
            'berat': 'Berat Badan (kg)',
            'berat_badan': 'Berat Badan (kg)',
            'tinggi': 'Tinggi Badan (cm)',
            'lila': 'Lingkar Lengan Atas / LiLA (cm)',
            'lingkar_kepala': 'Lingkar Kepala (cm)',
            'cara_ukur': 'Posisi Pengukuran',
            'pitting_edema': 'Pitting Edema',
            'tekanan_darah': 'Tekanan Darah (mmHg)',

            // Intervensi & Checklist Balita
            'vit_a': 'Pemberian Vitamin A',
            'imunisasi': 'Pemberian Imunisasi',
            'detail_imunisasi': 'Rincian Imunisasi',
            'obat_cacing': 'Obat Cacing',
            'checklist_perkembangan_lengkap': 'Ceklis Perkembangan Sesuai',
            'catatan_kesehatan': 'Catatan Kesehatan Khusus',

            // Edukasi & Gizi (Lintas Sasaran)
            'edukasi': 'Edukasi/Penyuluhan',
            'rujuk': 'Rujukan Ke Faskes Lanjutan',
            'asi_eksklusif': 'ASI Eksklusif',
            'mt_pangan_lokal': 'MT Pangan Lokal',
            'mpasi_mbs_prohe': 'MPASI Protein Hewani',
            'mbg': 'Makan Bergizi Gratis (MBG)',
            'kelas_ibu_balita': 'Kelas Ibu Balita',
            'mengikuti_kelas_ibu_hamil': 'Kelas Ibu Hamil',

            // Kehamilan & Nifas Khusus
            'ttd_diterima': 'Tablet Tambah Darah (TTD) Diberikan',
            'mt_bumil_kek': 'MT Ibu Hamil KEK',
            'pemberian_vit_a': 'Vitamin A (Ibu Nifas)',
            'menyusui': 'Ibu Menyusui',
            'kb_pasca_persalinan': 'KB Pasca Persalinan',

            // Relasi Kader
            'kader_pendaftaran_id': 'Petugas Pendaftaran',
            'kader_pengukur_id': 'Petugas Pengukuran',
            'kader_pencatat_id': 'Petugas Pencatatan',
            'nakes_tindakan_id': 'Bidan Pelaksana',
            'kader_penyuluh_id': 'Petugas Penyuluhan',
          };
          const displayKey = keyLabels[diff.key] || diff.key.replace(/_/g, ' ');

          return (
            <li key={diff.key} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
              <span className="font-semibold text-slate-600 w-full sm:w-48 md:w-56 shrink-0 capitalize">{displayKey}</span>
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span className="bg-red-50 text-red-700 px-2 py-1 rounded text-xs line-through truncate max-w-[45%]" title={oldValText}>
                  {oldValText}
                </span>
                <span className="text-slate-400 shrink-0">➔</span>
                <span className="bg-emerald-50 text-emerald-700 px-2 py-1 rounded text-xs font-semibold truncate max-w-[45%]" title={newValText}>
                  {newValText}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

const AuditLog = () => {
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedRows, setExpandedRows] = useState({});

  // Filters state
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch] = useDebounce(searchTerm, 500);
  const [filterModule, setFilterModule] = useState('all');
  const [filterEvent, setFilterEvent] = useState('all');
  const [filterActor, setFilterActor] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Reset page to 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, filterModule, filterEvent, filterActor, dateFrom, dateTo]);

  // Fetch users for actor filter
  const { data: usersData } = useQuery({
    queryKey: ['master-users'],
    queryFn: async () => {
      const response = await api.get('/master/user', { params: { limit: 'all' } });
      const result = response.data.data;
      if (Array.isArray(result)) return result;
      if (result && Array.isArray(result.data)) return result.data;
      return [];
    },
    staleTime: 60000 * 5, // 5 minutes
  });

  // Fetch audit logs
  const { data: logResponse, isLoading, isFetching } = useQuery({
    queryKey: ['audit-logs', currentPage, debouncedSearch, filterModule, filterEvent, filterActor, dateFrom, dateTo],
    queryFn: async () => {
      try {
        const params = new URLSearchParams({
          page: currentPage,
        });

        if (debouncedSearch) params.append('keyword', debouncedSearch);
        if (filterModule !== 'all') params.append('subject_type', filterModule);
        if (filterEvent !== 'all') params.append('event', filterEvent);
        if (filterActor !== 'all') params.append('causer_id', filterActor);
        if (dateFrom) params.append('date_from', dateFrom);
        if (dateTo) params.append('date_to', dateTo);

        const response = await api.get(`/audit-log?${params.toString()}`);
        return response.data;
      } catch (error) {
        toast.error(error.response?.data?.message || 'Gagal mengambil data riwayat aktivitas.');
        return null;
      }
    },
    keepPreviousData: true,
  });

  const logs = logResponse?.data || [];
  const pagination = logResponse?.pagination || null;

  const handleResetFilters = () => {
    setSearchTerm('');
    setFilterModule('all');
    setFilterEvent('all');
    setFilterActor('all');
    setDateFrom('');
    setDateTo('');
    setCurrentPage(1);
  };

  const toggleRow = (id) => {
    setExpandedRows(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const getActionColor = (action) => {
    const act = (action || '').toLowerCase();
    if (act.includes('created') || act === 'created' || act.includes('tambah')) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    if (act.includes('updated') || act === 'updated' || act.includes('ubah') || act.includes('edit')) return 'bg-blue-100 text-blue-700 border-blue-200';
    if (act.includes('deleted') || act === 'deleted' || act.includes('hapus')) return 'bg-red-100 text-red-700 border-red-200';
    if (act === 'logout_idle') return 'bg-slate-100 text-slate-600 border-slate-200';
    if (act === 'password_reset_by_admin') return 'bg-amber-100 text-amber-700 border-amber-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const translateAction = (action) => {
    const act = (action || '').toLowerCase();
    if (act === 'created') return 'Dibuat';
    if (act === 'updated') return 'Diperbarui';
    if (act === 'deleted') return 'Dihapus';
    if (act === 'logout') return 'Logout Manual';
    if (act === 'logout_idle') return 'Sesi Habis (Idle)';
    if (act === 'login_success') return 'Login Sukses';
    if (act === 'login_failed') return 'Login Gagal';
    if (act === 'password_reset_by_admin') return 'Password Direset Admin';
    return action;
  };

  const MODULE_OPTIONS = [
    { value: 'balita', label: 'Balita' },
    { value: 'bumil', label: 'Ibu Hamil & Nifas' },
    { value: 'kehamilan', label: 'Kehamilan' },
    { value: 'kunjungan-balita', label: 'Kunjungan Balita' },
    { value: 'kunjungan-bumil', label: 'Kunjungan Ibu Hamil' },
    { value: 'kunjungan-nifas', label: 'Kunjungan Nifas' },
    { value: 'evaluasi-mpasi', label: 'Monitoring MPASI' },
    { value: 'jadwal-posyandu', label: 'Sesi Posyandu' },
    { value: 'jadwal-mpasi', label: 'Sesi MPASI' },
    { value: 'posyandu', label: 'Posyandu' },
    { value: 'nagari', label: 'Nagari' },
    { value: 'user', label: 'Pengguna' },
  ];

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-[1400px] mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Riwayat Aktivitas
        </h1>
        <p className="hidden md:block text-sm text-slate-500 mt-1">
          Pantau seluruh perubahan data (tambah, ubah, hapus) yang terjadi di dalam sistem secara kronologis.
        </p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-visible flex flex-col h-full">
        <div className="p-3 md:p-4 border-b border-slate-200 flex flex-col bg-slate-50/50 rounded-t-xl gap-3">
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between w-full">
            <div className="flex gap-2 w-full md:max-w-md">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10 pointer-events-none" />
                <Input
                  className="pl-9 pr-9 bg-white h-9 focus-visible:ring-blue-500 transition-shadow"
                  placeholder="Cari NIK, Nama, atau detail perubahan..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              
              {/* Mobile Filter Button */}
              <Button
                variant="outline"
                size="sm"
                className="md:hidden shrink-0 h-9 px-3 border-slate-200 text-slate-700 bg-white relative"
                onClick={() => setIsFilterOpen(!isFilterOpen)}
              >
                <Filter className="w-4 h-4" />
                {(filterModule !== 'all' || filterEvent !== 'all' || filterActor !== 'all' || dateFrom || dateTo) && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-500"></span>
                )}
              </Button>
            </div>

            {/* Desktop Filter Button */}
            <Button
              variant="outline"
              className="hidden md:flex items-center gap-2 border-slate-200 text-slate-700 h-9 w-auto bg-white"
              onClick={() => setIsFilterOpen(!isFilterOpen)}
            >
              <Filter className="w-4 h-4" />
              Filter Lanjutan
              {(filterModule !== 'all' || filterEvent !== 'all' || filterActor !== 'all' || dateFrom || dateTo) && (
                <Badge variant="secondary" className="ml-1 bg-blue-100 text-blue-700 hover:bg-blue-200 px-1.5 py-0 text-[10px]">
                  Aktif
                </Badge>
              )}
              {isFilterOpen ? <ChevronUp className="w-4 h-4 ml-1 text-slate-400" /> : <ChevronDown className="w-4 h-4 ml-1 text-slate-400" />}
            </Button>
          </div>

          {/* Collapsible Filter Dropdowns */}
          {isFilterOpen && (
            <div className="pt-3 md:pt-4 border-t border-slate-100 grid grid-cols-2 md:flex md:flex-row flex-wrap gap-3 md:gap-4 items-end">
              <div className="col-span-1 w-full md:w-40">
                <Label className="mb-1.5 block text-slate-600 text-[11px] md:text-sm font-medium">Modul (Tabel)</Label>
                <Select value={filterModule} onValueChange={setFilterModule}>
                  <SelectTrigger className="bg-slate-50 border-slate-200 w-full focus:ring-blue-500 h-9 text-xs md:text-sm">
                    <SelectValue placeholder="Modul">
                      {filterModule === 'all'
                        ? 'Semua Modul'
                        : (MODULE_OPTIONS.find(m => m.value === filterModule)?.label || 'Semua Modul')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Modul</SelectItem>
                    {MODULE_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-1 w-full md:w-36">
                <Label className="mb-1.5 block text-slate-600 text-[11px] md:text-sm font-medium">Aksi</Label>
                <Select value={filterEvent} onValueChange={setFilterEvent}>
                  <SelectTrigger className="bg-slate-50 border-slate-200 w-full focus:ring-blue-500 h-9 text-xs md:text-sm">
                    <SelectValue placeholder="Aksi">
                      {filterEvent === 'all'
                        ? 'Semua Aksi'
                        : (filterEvent === 'created' ? 'Tambah' : filterEvent === 'updated' ? 'Ubah' : filterEvent === 'deleted' ? 'Hapus' : 'Semua Aksi')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Aksi</SelectItem>
                    <SelectItem value="created">Ditambahkan</SelectItem>
                    <SelectItem value="updated">Diperbarui</SelectItem>
                    <SelectItem value="deleted">Dihapus</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 md:col-span-1 w-full md:w-48">
                <Label className="mb-1.5 block text-slate-600 text-[11px] md:text-sm font-medium">Pelaku (Aktor)</Label>
                <Select value={filterActor} onValueChange={setFilterActor}>
                  <SelectTrigger className="bg-slate-50 border-slate-200 w-full focus:ring-blue-500 h-9 text-xs md:text-sm">
                    <SelectValue placeholder="Pengguna">
                      {filterActor === 'all'
                        ? 'Semua Pengguna'
                        : (usersData?.find(u => u.id.toString() === filterActor)?.nama_lengkap || 'Pengguna')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Pengguna</SelectItem>
                    {usersData?.map(u => (
                      <SelectItem key={u.id} value={u.id.toString()}>{u.nama_lengkap}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 w-full md:w-auto md:min-w-[300px] md:ml-auto">
                <Label className="mb-1.5 block text-slate-600 text-[11px] md:text-sm font-medium flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Rentang Waktu
                </Label>
                <div className="grid grid-cols-2 sm:flex sm:flex-row items-center gap-2">
                  <Input type="date" className="bg-slate-50 border-slate-200 h-9 w-full text-xs md:text-sm px-2 md:px-3" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
                  <span className="hidden sm:inline-block text-slate-400 text-sm">-</span>
                  <Input type="date" className="bg-slate-50 border-slate-200 h-9 w-full text-xs md:text-sm px-2 md:px-3" value={dateTo} onChange={e => setDateTo(e.target.value)} />
                </div>
              </div>
              <Button
                variant="outline"
                className="col-span-2 md:w-auto w-full shrink-0 border-slate-200 text-slate-600 hover:bg-slate-100 h-9 text-sm"
                onClick={handleResetFilters}
              >
                Reset
              </Button>
            </div>
          )}
        </div>

        {/* Main Table Content */}
        <div className="w-full overflow-x-auto bg-white rounded-xl shadow-sm border border-slate-200">
          <table className="w-full text-left text-sm text-slate-600 whitespace-nowrap md:whitespace-normal">
            <thead className="bg-slate-100 sticky top-0 z-10 shadow-sm border-b border-slate-200 text-sm text-slate-700">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu Kejadian</th>
                <th className="px-4 py-3 font-semibold">Aktor (Pelaku)</th>
                <th className="px-4 py-3 font-semibold">Modul & Target</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
                <th className="px-4 py-3 font-semibold text-center w-32">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading || isFetching ? (
                <tr>
                  <td colSpan="5" className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center text-slate-500">
                      <Loader2 className="w-8 h-8 animate-spin text-blue-500 mb-3" />
                      <p className="animate-pulse">Memuat data log aktivitas...</p>
                    </div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="5" className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center text-slate-500">
                      <Filter className="w-10 h-10 text-slate-300 mb-3" />
                      <p className="font-medium text-slate-700 text-base">Tidak Ada Aktivitas Ditemukan</p>
                      <p className="text-sm mt-1">Coba sesuaikan filter pencarian untuk melihat data lain.</p>
                      <Button variant="outline" size="sm" className="mt-4" onClick={handleResetFilters}>Reset Filter</Button>
                    </div>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const isExpanded = !!expandedRows[log.id];
                  const hasChanges = (log.data_lama && Object.keys(log.data_lama).length > 0) || (log.data_baru && Object.keys(log.data_baru).length > 0);

                  return (
                    <React.Fragment key={log.id}>
                      <tr className={`transition-colors hover:bg-slate-50/70 ${isExpanded ? 'bg-slate-50/70' : ''}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 text-slate-900 font-medium">
                            <Clock className="w-4 h-4 text-slate-400" />
                            {formatDateTime(log.waktu)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                              {log.pelaku.charAt(0)}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-800">{log.pelaku}</div>
                              <div className="text-[11px] uppercase tracking-wider text-slate-500">{log.role_pelaku}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-0.5">
                              {typeof log.model_type === 'string' ? log.model_type.replace('-', ' ') : 'Sistem'}
                            </span>
                            <span className="font-medium text-slate-800">
                              {log.identitas_sasaran}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className={`${getActionColor(log.event)} capitalize px-2.5 py-0.5 font-semibold tracking-wide`}>
                            {translateAction(log.event)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            className={`h-8 px-3 text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all ${!hasChanges && 'opacity-50 cursor-not-allowed'}`}
                            onClick={() => hasChanges && toggleRow(log.id)}
                            disabled={!hasChanges}
                          >
                            {isExpanded ? 'Tutup' : 'Lihat'}
                            <ChevronDown className={`w-4 h-4 ml-1.5 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                          </Button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan="5" className="px-0 py-0 border-b-0">
                            <div className="bg-slate-50/50 border-t border-slate-100 p-6 shadow-inner animate-in fade-in slide-in-from-top-2 duration-300">
                              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                                <div className="mb-4 pb-3 border-b border-slate-100 flex items-center gap-2 text-slate-800">
                                  <FileText className="w-4 h-4 text-blue-500" />
                                  <h4 className="font-semibold text-sm">Deskripsi Aksi: <span className="font-normal text-slate-600 ml-1">{log.aksi}</span></h4>
                                </div>
                                <DataDiffViewer oldData={log.data_lama} newData={log.data_baru} />
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Section */}
        {pagination && pagination.last_page > 1 && (
          <div className="border-t border-slate-200 bg-white sticky bottom-0 z-20 rounded-b-xl shadow-[0_-4px_10px_rgba(0,0,0,0.03)]">
            <Pagination
              currentPage={pagination.current_page}
              totalPages={pagination.last_page}
              onPageChange={setCurrentPage}
              disabled={isLoading || isFetching}
              totalData={pagination.total}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default AuditLog;
