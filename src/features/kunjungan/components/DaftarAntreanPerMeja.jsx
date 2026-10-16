import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw, AlertCircle, Baby, PersonStanding, Trash2, AlertTriangle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/axios';

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import PelayananBalitaDrawer from './PelayananBalitaDrawer';
import PelayananBumilDrawer from './PelayananBumilDrawer';
import PelayananNifasDrawer from './PelayananNifasDrawer';
import { NikDisplay } from '@/components/ui/NikDisplay';
import { calculateAgeInMonths, formatUsiaKehamilan, calculateNifasAgeDays } from '@/lib/utils';
import useAuthStore from '@/store/authStore';

/**
 * Komponen antrean gabungan per meja.
 * Menggunakan data dari parent (summaryData dari /antrean/hari-ini) 
 * yang sudah ter-cache, sehingga switch tab = instant, zero loading.
 * 
 * @param {string} status - Status pelayanan filter (e.g., 'antri_meja_2')
 * @param {object} summaryData - Data hari ini dari parent query (balita[] + ibu_hamil[])
 * @param {string} emptyMessage - Pesan saat antrean kosong
 */
const DaftarAntreanPerMeja = ({ status, summaryData, emptyMessage = 'Tidak ada antrean.' }) => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  
  const [selectedBalita, setSelectedBalita] = useState(null);
  const [selectedBumil, setSelectedBumil] = useState(null);
  const [selectedNifas, setSelectedNifas] = useState(null);

  const [itemToDelete, setItemToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  // Filter & gabungkan dari data parent yang sudah ter-cache — tidak ada fetch tambahan
  const mergedQueue = (() => {
    if (!summaryData) return [];
    const balitaItems = (summaryData.balita || [])
      .filter(b => b.status_pelayanan === status)
      .map(item => ({
        ...item,
        _tipe: 'balita',
        _nama: item.balita?.nama_anak || 'Balita',
        _detailLabel: 'Usia: ',
        _detailValue: `${item.balita?.tgl_lahir ? calculateAgeInMonths(item.balita.tgl_lahir) : '-'} bulan`,
        _nik: item.balita?.nik,
        _sortKey: new Date(item.created_at).getTime(),
      }));
    const bumilItems = (summaryData.ibu_hamil || [])
      .filter(b => b.status_pelayanan === status)
      .map(item => ({
        ...item,
        _tipe: 'bumil',
        _nama: item.ibu_hamil?.nama_ibu || 'Ibu Hamil',
        _detailLabel: 'Usia Kandungan: ',
        _detailValue: formatUsiaKehamilan(item.ibu_hamil?.kehamilan_aktif?.hpht || item.ibu_hamil?.hpht_pendaftaran),
        _nik: item.ibu_hamil?.nik,
        _sortKey: new Date(item.created_at).getTime(),
      }));
      const nifasItems = (summaryData.ibu_nifas || [])
      .filter(b => b.status_pelayanan === status)
      .map(item => ({
        ...item,
        _tipe: 'nifas',
        _nama: item.kehamilan?.ibu?.nama_ibu || 'Ibu Nifas',
        _detailLabel: 'Usia Nifas: ',
        _detailValue: item.kehamilan?.tanggal_selesai ? `${calculateNifasAgeDays(item.kehamilan.tanggal_selesai)} Hari` : '-',
        _nik: item.kehamilan?.ibu?.nik,
        _sortKey: new Date(item.created_at).getTime(),
      }));
    return [...balitaItems, ...bumilItems, ...nifasItems].sort((a, b) => a._sortKey - b._sortKey);
  })();

  const handleRefresh = () => {
    // Refresh satu-satunya sumber data: query hari-ini di parent
    queryClient.invalidateQueries({ queryKey: ['antrean', 'hari-ini'] });
  };

  const isRefreshing = queryClient.isFetching({ queryKey: ['antrean', 'hari-ini'] }) > 0;

  const handleCardClick = (item) => {
    if (item._tipe === 'balita') {
      setSelectedBalita(item);
    } else if (item._tipe === 'bumil') {
      setSelectedBumil(item);
    } else {
      setSelectedNifas(item);
    }
  };

  const handlePelayananSuccess = () => {
    // Semua antrean (hari ini & Belum Hadir), riwayat sasaran, dan dasbor ikut segar.
    queryClient.invalidateQueries({ queryKey: ['antrean'] });
    queryClient.invalidateQueries({ queryKey: ['riwayat'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await api.delete(`/kunjungan/${itemToDelete._tipe}/${itemToDelete.id}`);
      toast.success('Kunjungan berhasil dibatalkan.');
      setItemToDelete(null);
      handlePelayananSuccess();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal membatalkan kunjungan.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col">
      {/* Header bar */}
      <div className="p-3 bg-white border-b flex items-center justify-end sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="h-8 w-8 text-slate-500"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
          <Badge variant="secondary" className="px-3 py-1 bg-slate-100 text-slate-700 font-semibold rounded-md">
            {mergedQueue.length} {status === 'selesai' ? 'sasaran' : 'antrean'}
          </Badge>
        </div>
      </div>

      {/* Queue list */}
      <div className="p-3 space-y-2">
        {mergedQueue.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 py-12">
            <AlertCircle className="h-12 w-12 mb-3 text-slate-300" />
            <p className="text-sm">{emptyMessage}</p>
          </div>
        ) : (
          mergedQueue.map((item, idx) => (
            <div 
              key={`${item._tipe}-${item.id}`}
              onClick={() => handleCardClick(item)}
              className="bg-white p-3.5 rounded-xl shadow-sm border border-slate-200 hover:border-teal-300 hover:shadow-md transition-all cursor-pointer flex items-center gap-3 group"
            >
              {/* Nomor antrean */}
              <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-600 shrink-0 group-hover:bg-teal-50 group-hover:text-teal-700 transition-colors">
                {idx + 1}
              </div>

              {/* Info pasien */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-0.5">
                  <h3 className="font-semibold text-slate-800 text-sm break-words min-w-0 group-hover:text-teal-700 transition-colors">
                    {item._nama}
                  </h3>
                  {item._tipe === 'balita' && (
                    <Badge variant="outline" className="text-xs bg-teal-50 text-teal-600 border-teal-200 shrink-0">
                      <Baby className="h-3 w-3 mr-0.5" /> Balita
                    </Badge>
                  )}
                  {item._tipe === 'bumil' && (
                    <Badge variant="outline" className="text-xs bg-pink-50 text-pink-600 border-pink-200 shrink-0">
                      <PersonStanding className="h-3 w-3 mr-0.5" /> Bumil
                    </Badge>
                  )}
                  {item._tipe === 'nifas' && (
                    <Badge variant="outline" className="text-xs bg-indigo-50 text-indigo-600 border-indigo-200 shrink-0">
                      <PersonStanding className="h-3 w-3 mr-0.5" /> Nifas
                    </Badge>
                  )}
                </div>
                <div className="text-xs text-slate-500 flex flex-col gap-0.5 mt-1">
                  <NikDisplay nik={item._nik} className="text-slate-500" />
                  <p className="truncate">
                    {item._detailLabel}
                    <span className="font-medium text-slate-700">{item._detailValue}</span>
                  </p>
                </div>
              </div>

              {/* Aksi */}
              {status === 'antri_meja_2' && user?.role === 'kader' && (
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 border-red-200 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity focus:opacity-100"
                  onClick={(e) => {
                    e.stopPropagation();
                    setItemToDelete(item);
                  }}
                  title="Batalkan Kunjungan"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))
        )}
      </div>

      {/* Drawers */}
      {selectedBalita && (
        <PelayananBalitaDrawer
          isOpen={!!selectedBalita}
          onClose={() => setSelectedBalita(null)}
          kunjungan={selectedBalita}
          onSuccess={handlePelayananSuccess}
          isReadOnly={user?.role === 'petugas_gizi'}
        />
      )}
      {selectedBumil && (
        <PelayananBumilDrawer
          isOpen={!!selectedBumil}
          onClose={() => setSelectedBumil(null)}
          kunjungan={selectedBumil}
          onSuccess={handlePelayananSuccess}
          isReadOnly={user?.role === 'petugas_gizi'}
        />
      )}
      {selectedNifas && (
        <PelayananNifasDrawer
          isOpen={!!selectedNifas}
          onClose={() => setSelectedNifas(null)}
          kunjungan={selectedNifas}
          onSuccess={handlePelayananSuccess}
          isReadOnly={user?.role === 'petugas_gizi'}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!itemToDelete} onOpenChange={(open) => !open && setItemToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Batalkan Pendaftaran Kunjungan?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin membatalkan pendaftaran kunjungan untuk <strong>{itemToDelete?._nama}</strong>? Sasaran akan kembali ke daftar Belum Hadir dan dapat didaftarkan ulang.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Tutup</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isDeleting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Membatalkan...</>
              ) : 'Ya, Batalkan'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default DaftarAntreanPerMeja;
