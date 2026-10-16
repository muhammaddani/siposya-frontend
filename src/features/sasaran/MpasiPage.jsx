import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Search, Check, ArrowUpDown, ArrowUp, ArrowDown, X, Filter } from 'lucide-react';
import { useDebounce } from 'use-debounce';
import api from '@/lib/axios';

import { usePosyandu } from '@/hooks/useMasterData';
import { useAuth } from '@/hooks/useAuth';

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { NikDisplay } from '@/components/ui/NikDisplay';

import MpasiTab from './components/MpasiTab';
import { calculateAgeInMonths, parseDate, samaTriwulan, labelTriwulan, urutkanEvaluasiMpasi, ANGKA_ROMAWI } from '@/lib/utils';

/*
 * Kolom I-VII = pemeriksaan ke-1 s.d. ke-7 menurut urutan tanggal. Monitoring sekali per
 * triwulan kalender di bulan mana pun, sehingga rentang usia 6-23 bulan (18 bulan) menyentuh
 * paling banyak 7 triwulan. Kolom tidak dipetakan ke rentang usia 3 bulan (6-8, 9-11, ...):
 * tanggal sesi tidak tetap, jadi satu rentang usia bisa berisi 0 atau 2 pemeriksaan.
 */
const JUMLAH_KOLOM = ANGKA_ROMAWI.length;

const tanggalPendek = (value) =>
  parseDate(value)?.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: '2-digit' }) ?? '-';

const statusTriwulanIni = (balita) => {
  const evaluasi = (balita.evaluasi_mpasi || []).find(e => samaTriwulan(e.tanggal_monitoring, new Date()));
  if (evaluasi) return { status: 'sudah', evaluasi };
  const umur = calculateAgeInMonths(balita.tgl_lahir);
  return { status: umur >= 6 && umur <= 23 ? 'belum' : 'diluar_usia' };
};

const SelPemeriksaan = ({ evaluasi, ke }) => {
  if (!evaluasi) return <span className="text-slate-300 font-medium">-</span>;
  const tanggal = tanggalPendek(evaluasi.tanggal_monitoring);
  const triwulan = labelTriwulan(evaluasi.tanggal_monitoring);
  return (
    <div className="flex flex-col items-center leading-tight" title={`Pemeriksaan ke-${ke}: ${tanggal} (${triwulan})`}>
      <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">{tanggal}</span>
      <span className="text-[10px] text-slate-500 whitespace-nowrap">{triwulan}</span>
    </div>
  );
};

const BadgeTriwulanIni = ({ balita }) => {
  const { status, evaluasi } = statusTriwulanIni(balita);
  if (status === 'sudah') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap" title={`Sudah diperiksa ${tanggalPendek(evaluasi.tanggal_monitoring)}`}>
        <Check className="h-3 w-3" strokeWidth={3} /> Sudah
      </span>
    );
  }
  if (status === 'belum') {
    return <span className="inline-flex rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-700 whitespace-nowrap">Belum</span>;
  }
  return <span className="text-slate-300 font-medium" title="Di luar usia 6-23 bulan">-</span>;
};

const MpasiPage = () => {
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch] = useDebounce(searchTerm, 500);
  const { user } = useAuth();

  const [filterPosyandu, setFilterPosyandu] = useState('all');
  const [filterAge, setFilterAge] = useState('6-23');
  const [sortConfig, setSortConfig] = useState({ key: '', direction: '' });
  const [showFilter, setShowFilter] = useState(false);

  const { data: allPosyandus = [] } = usePosyandu();
  const globalRoles = ['admin', 'petugas_gizi', 'koordinator_gizi', 'koordinator_imunisasi'];
  const posyandus = user && globalRoles.includes(user.role) ? allPosyandus : (user?.posyandus || []);

  const [selectedBalita, setSelectedBalita] = useState(null);

  const { data: queryData, isLoading, isFetching } = useQuery({
    queryKey: ['sasaran', 'balita', page, debouncedSearch, filterPosyandu, filterAge, sortConfig.key, sortConfig.direction],
    queryFn: async () => {
      const response = await api.get('/sasaran/balita', {
        params: {
          page,
          search: debouncedSearch || undefined,
          posyandu_id: filterPosyandu === 'all' ? undefined : filterPosyandu,
          age_range: filterAge === 'all' ? undefined : filterAge,
          sort_by: sortConfig.key,
          sort_dir: sortConfig.direction,
          include_mpasi: true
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
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.total) {
      setPage(newPage);
    }
  };

  const handleSort = (key) => {
    setSortConfig((current) => {
      if (current.key === key) {
        if (current.direction === 'asc') return { key, direction: 'desc' };
        if (current.direction === 'desc') return { key: '', direction: '' };
      }
      return { key, direction: 'asc' };
    });
    setPage(1);
  };

  const renderSortIcon = (columnKey) => {
    if (sortConfig.key !== columnKey) return <ArrowUpDown className="h-3 w-3 text-slate-300" />;
    if (sortConfig.direction === 'asc') return <ArrowUp className="h-3 w-3 text-teal-600" />;
    if (sortConfig.direction === 'desc') return <ArrowDown className="h-3 w-3 text-teal-600" />;
    return <ArrowUpDown className="h-3 w-3 text-slate-300" />;
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
      <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Monitoring MPASI</h1>
          <p className="hidden md:block text-sm text-slate-500 mt-1">Kelola kuesioner MPASI (Makanan Pendamping ASI) triwulanan untuk balita usia 6-23 bulan. Kolom I-VII adalah pemeriksaan ke-1 s.d. ke-7 menurut urutan tanggal; satu pemeriksaan per triwulan kalender.</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row justify-between gap-3 bg-slate-50/50">
          <div className="flex gap-2 w-full md:max-w-md">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Cari nama atau NIK balita..."
                className="pl-9 pr-9 bg-white h-9"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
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
            
            <Button variant="outline" size="sm" onClick={() => setShowFilter(!showFilter)} className="md:hidden shrink-0 h-9 px-3 border-slate-200 bg-white">
              <Filter className="h-4 w-4" />
            </Button>
          </div>
          
          <div className={`${showFilter ? 'grid' : 'hidden'} md:flex grid-cols-2 sm:flex-row gap-2 w-full md:w-auto`}>
            {posyandus.length > 1 && (
              <Select value={filterPosyandu} onValueChange={(val) => { setFilterPosyandu(val); setPage(1); }}>
                <SelectTrigger className="col-span-1 sm:col-span-1 h-9 w-full md:w-48 bg-white focus:ring-teal-500">
                  <SelectValue placeholder="Semua Posyandu">
                    {filterPosyandu && filterPosyandu !== 'all'
                      ? (posyandus.find(p => String(p.id) === filterPosyandu)?.nama_posyandu || 'Semua Posyandu')
                      : 'Semua Posyandu'
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="end">
                  <SelectItem value="all">Semua Posyandu</SelectItem>
                  {posyandus.map(p => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.nama_posyandu}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={filterAge} onValueChange={(val) => { setFilterAge(val); setPage(1); }}>
              <SelectTrigger className="col-span-1 sm:col-span-1 h-9 w-full md:w-48 bg-white focus:ring-teal-500">
                <SelectValue placeholder="Semua Usia">
                  {(val) => {
                    if (!val || val === 'all') return 'Semua Usia';
                    const list = [
                      { value: '6-23', label: '6 - 23 Bulan' },
                      { value: '12-23', label: '12 - 23 Bulan' },
                      { value: '>23', label: 'Di Atas 23 Bulan' }
                    ];
                    return list.find(m => m.value === val)?.label || 'Semua Usia';
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} align="end">
                <SelectItem value="all">Semua Usia</SelectItem>
                <SelectItem value="6-23">6–23 bulan</SelectItem>
                <SelectItem value="12-23">12–23 bulan</SelectItem>
                <SelectItem value=">23">Di atas 23 bulan</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Content/Table */}
        <div className="bg-slate-50/30">
          <div className={`hidden md:block overflow-x-auto transition-opacity duration-200 ${isFetching ? 'opacity-50 pointer-events-none' : ''}`}>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-100 text-sm sticky top-0 z-10 shadow-sm border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold text-slate-700 whitespace-nowrap w-12 text-center">No</th>
                  <th
                    className="px-4 py-3 font-semibold text-slate-700 whitespace-nowrap cursor-pointer hover:bg-slate-200 transition-colors select-none"
                    onClick={() => handleSort('nama_anak')}
                  >
                    <div className="flex items-center gap-1">Nama Balita {renderSortIcon("nama_anak")}</div>
                  </th>
                  <th
                    className="px-4 py-3 font-semibold text-slate-700 cursor-pointer hover:bg-slate-200 transition-colors select-none"
                    onClick={() => handleSort('tgl_lahir')}
                  >
                    <div className="flex items-center gap-1">Usia Saat Ini {renderSortIcon("tgl_lahir")}</div>
                  </th>
                  {ANGKA_ROMAWI.map((r, i) => (
                    <th key={r} className="px-2 py-3 font-semibold text-slate-700 text-center" title={`Pemeriksaan ke-${i + 1} (urut tanggal)`}>{r}</th>
                  ))}
                  <th className="px-3 py-3 font-semibold text-slate-700 text-center whitespace-nowrap" title="Status pemeriksaan pada triwulan kalender berjalan">
                    Triwulan Ini
                    <div className="text-[10px] font-normal text-slate-500">{labelTriwulan(new Date())}</div>
                  </th>
                  <th className="px-4 py-3 font-semibold text-slate-700 text-center w-32">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      <td className="px-4 py-3"><Skeleton className="h-4 w-4" /></td>
                      <td className="px-4 py-3"><Skeleton className="h-4 w-48" /></td>
                      <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                      {Array.from({ length: JUMLAH_KOLOM + 1 }).map((_, k) => (
                        <td key={k} className="px-2 py-3 text-center"><Skeleton className="h-4 w-8 mx-auto" /></td>
                      ))}
                      <td className="px-4 py-3 text-right"><Skeleton className="h-8 w-24 ml-auto" /></td>
                    </tr>
                  ))
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan={JUMLAH_KOLOM + 4} className="px-6 py-12 text-center text-slate-500">
                      Tidak ada data balita ditemukan.
                    </td>
                  </tr>
                ) : (
                  data.map((item, index) => (
                    <tr key={item.nik} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 text-center font-medium text-slate-500">
                        {(pagination.current - 1) * 15 + index + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{item.nama_anak}</div>
                        <NikDisplay nik={item.nik} className="mt-0.5 text-slate-500" />
                      </td>
                      <td className="px-4 py-3">
                        {calculateAgeInMonths(item.tgl_lahir)} bulan
                      </td>
                      {(() => {
                        const urut = urutkanEvaluasiMpasi(item.evaluasi_mpasi);
                        return ANGKA_ROMAWI.map((r, i) => (
                          <td key={r} className="px-2 py-3 text-center">
                            <SelPemeriksaan evaluasi={urut[i]} ke={i + 1} />
                            {i === JUMLAH_KOLOM - 1 && urut.length > JUMLAH_KOLOM && (
                              <div className="text-[10px] text-slate-500">+{urut.length - JUMLAH_KOLOM} lainnya</div>
                            )}
                          </td>
                        ));
                      })()}
                      <td className="px-3 py-3 text-center"><BadgeTriwulanIni balita={item} /></td>
                      <td className="px-4 py-3 text-center">
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-teal-200 text-teal-700 hover:bg-teal-50"
                          onClick={() => setSelectedBalita(item)}
                        >
                          {['petugas_gizi', 'koordinator_gizi'].includes(user?.role) ? 'Kelola MPASI' : 'Lihat MPASI'}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Tampilan Mobile (Kartu) */}
          <div className={`md:hidden flex flex-col p-4 gap-3 transition-opacity duration-200 ${isFetching ? 'opacity-50 pointer-events-none' : ''}`}>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <Skeleton className="h-16 w-full" />
                </div>
              ))
            ) : data.length === 0 ? (
              <div className="p-4 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
                Tidak ada data balita ditemukan.
              </div>
            ) : (
              data.map((item, index) => (
                <div key={item.nik} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <span className="bg-slate-100 text-slate-500 text-xs font-semibold px-2 py-0.5 rounded-md shrink-0 mt-0.5">
                      #{(pagination.current - 1) * 15 + index + 1}
                    </span>
                    <h3 className="font-bold text-slate-900 break-words min-w-0 text-base">{item.nama_anak}</h3>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <NikDisplay nik={item.nik} className="text-slate-500" />
                    <span className="font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">{calculateAgeInMonths(item.tgl_lahir)} bulan</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs mt-1">
                    <span className="text-slate-500">Triwulan ini ({labelTriwulan(new Date())})</span>
                    <BadgeTriwulanIni balita={item} />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {urutkanEvaluasiMpasi(item.evaluasi_mpasi).map((evaluasi, i) => (
                      <div key={evaluasi.id} className="flex flex-col items-center justify-center px-1.5 py-1 rounded bg-emerald-50 text-emerald-700 leading-tight" title={`Pemeriksaan ke-${i + 1} (${labelTriwulan(evaluasi.tanggal_monitoring)})`}>
                        <span className="text-[10px] font-bold">{ANGKA_ROMAWI[i] ?? i + 1}</span>
                        <span className="text-[10px] whitespace-nowrap">{tanggalPendek(evaluasi.tanggal_monitoring)}</span>
                      </div>
                    ))}
                    {!item.evaluasi_mpasi?.length && <span className="text-xs text-slate-400">Belum ada pemeriksaan MPASI.</span>}
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-100 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-teal-200 text-teal-700 hover:bg-teal-50 w-full"
                      onClick={() => setSelectedBalita(item)}
                    >
                      {['petugas_gizi', 'koordinator_gizi'].includes(user?.role) ? 'Kelola MPASI' : 'Lihat MPASI'}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pagination Footer */}
        {pagination.total > 1 && (
          <div className="border-t border-slate-100 bg-white sticky bottom-0 z-20 rounded-b-xl shadow-[0_-4px_10px_rgba(0,0,0,0.03)]">
            <Pagination
              currentPage={pagination.current}
              totalPages={pagination.total}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </div>

      <Dialog open={!!selectedBalita} onOpenChange={(open) => !open && setSelectedBalita(null)}>
        <DialogContent className="w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[85vh] flex flex-col p-0 overflow-hidden bg-slate-50 rounded-xl">
          <DialogHeader className="shrink-0 bg-white/80 backdrop-blur-md border-b border-slate-100 px-4 sm:px-6 pt-4 pb-3 shadow-sm text-left">
            <div className="flex flex-col">
              <span className="text-sm font-medium text-slate-500 mb-0.5 whitespace-nowrap pr-10">Monitoring MPASI</span>
              <DialogTitle className="text-lg sm:text-xl font-semibold text-slate-800 leading-tight pr-10">
                {selectedBalita?.nama_anak}
              </DialogTitle>
              <DialogDescription className="text-sm font-medium text-slate-600 flex flex-wrap items-center gap-2 mt-1.5 w-full">
                <NikDisplay nik={selectedBalita?.nik} className="text-slate-500 text-xs sm:text-sm" />
              </DialogDescription>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-6">
            {selectedBalita && <MpasiTab id={selectedBalita.id} />}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MpasiPage;
