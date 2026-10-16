import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Loader2, Scale, PenTool, Syringe, MessageSquareHeart, Lock, X } from 'lucide-react';
import api from '@/lib/axios';
import { useAuth } from '@/hooks/useAuth';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

import FormMeja2 from './nifas/FormMeja2';
import FormMeja3 from './nifas/FormMeja3';
import FormMeja4 from './nifas/FormMeja4';
import FormMeja5 from './nifas/FormMeja5';
import { alasanBacaSaja } from '../aksesPelayanan';
import { pesanErrorApi } from '@/lib/utils';

const PelayananNifasDrawer = ({ isOpen, onClose, kunjungan, onSuccess, isReadOnly: isReadOnlyProp }) => {
  const { user } = useAuth();
  
  let defaultTab = 'meja2';
  if (kunjungan?.kader_pengukur_id) defaultTab = 'meja3';
  if (kunjungan?.kader_pencatat_id) defaultTab = 'meja4';
  if (kunjungan?.nakes_tindakan_id) defaultTab = 'meja5';
  if (kunjungan?.status_pelayanan === 'selesai') defaultTab = 'meja5';

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [detailKunjungan, setDetailKunjungan] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchDetail = async () => {
    setIsLoading(true);
    try {
      const response = await api.get(`/kunjungan/nifas/${kunjungan.id}`);
      setDetailKunjungan(response.data.data);
    } catch (error) {
      toast.error(pesanErrorApi(error, 'Gagal memuat detail rekam medis kunjungan Nifas.'));
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && kunjungan?.id) {
      setActiveTab(defaultTab);
      fetchDetail();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, kunjungan?.id, defaultTab]);

  const isPastVisit = detailKunjungan?.jadwal_posyandu 
    ? new Date(detailKunjungan.jadwal_posyandu.tanggal_sesi).toDateString() !== new Date().toDateString()
    : false;
    
  const isSweeping = detailKunjungan?.jenis_kunjungan === 'kunjungan_rumah';

  let isLockedForKader = false;
  if (!isSweeping) {
      isLockedForKader = isPastVisit;
  } else {
      // Kunjungan sweeping terkunci jika sudah 'selesai' dan BUKAN terjadi hari ini
      if (detailKunjungan?.status_pelayanan === 'selesai' && detailKunjungan?.tanggal_kunjungan) {
          const visitDate = new Date(detailKunjungan.tanggal_kunjungan).toDateString();
          const today = new Date().toDateString();
          if (visitDate !== today) {
              isLockedForKader = true;
          }
      }
  }

  // Kondisi yang pasti ditolak BE tetapi tidak tercakup aturan per meja (mangkir, posyandu lain).
  const alasanHanyaBaca = alasanBacaSaja(detailKunjungan, user);
  const isReadOnly = isReadOnlyProp || !!alasanHanyaBaca || (isLockedForKader && user?.role !== 'bidan');

  const handleStepSuccess = () => {
    fetchDetail();
    if (onSuccess) onSuccess();
    
    if (isSweeping) {
      if (activeTab === 'meja2') setActiveTab('meja3');
      else if (activeTab === 'meja3') setActiveTab('meja4');
      else if (activeTab === 'meja4') setActiveTab('meja5');
      else onClose();
    } else {
      onClose();
    }
  };

  const calculateUsiaNifas = () => {
    const tglPersalinan = detailKunjungan?.kehamilan?.tanggal_selesai || kunjungan?.kehamilan?.tanggal_selesai;
    if (!tglPersalinan) return null;
    const tglKunjungan = kunjungan?.tanggal_kunjungan || detailKunjungan?.tanggal_kunjungan;
    if (!tglKunjungan) return null;
    const diffTime = Math.abs(new Date(tglKunjungan) - new Date(tglPersalinan));
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)); 
    return `${diffDays} Hari`;
  };

  const usiaNifas = calculateUsiaNifas();

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="w-[95vw] sm:max-w-md md:max-w-2xl lg:max-w-3xl max-h-[95vh] flex flex-col bg-slate-50 border-t-4 border-t-indigo-500 p-0 rounded-xl overflow-hidden">
        
        {/* Header - Fixed */}
        <div className="flex-shrink-0 p-4 sm:p-6 pb-2 sm:pb-2 border-b border-slate-200 bg-white shadow-sm z-10 relative">
          <DialogHeader className="text-left gap-0 relative">
            <button onClick={onClose} className="absolute right-0 top-0 p-2 -mr-2 -mt-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 rounded-full transition-colors shrink-0 z-10" aria-label="Tutup">
              <X className="w-5 h-5" />
            </button>

            <span className="text-sm font-medium text-slate-500 mb-1">Kunjungan:</span>
            <DialogTitle className="text-xl font-semibold text-slate-800 truncate pr-8">
              {/* Bentuk data berbeda per pintu masuk: antrean & sweeping membawa kehamilan.ibu,
                  dialog Riwayat membawa ibu_hamil. Field sasaran_nifas tidak pernah ada di BE. */}
              {kunjungan?.kehamilan?.ibu?.nama_ibu
                || detailKunjungan?.kehamilan?.ibu?.nama_ibu
                || kunjungan?.ibu_hamil?.nama_ibu
                || kunjungan?._nama
                || 'Memuat...'}
            </DialogTitle>
            
            <DialogDescription render={<div />} className="flex flex-col sm:flex-row sm:items-center justify-between mt-1 gap-2">
              <span className="text-sm text-slate-500 truncate">
                <span className="font-mono">{kunjungan?.ibu_hamil?.nik || kunjungan?.kehamilan?.ibu?.nik || kunjungan?._nik}</span>
                {usiaNifas && <span className="ml-2 font-medium">| {usiaNifas}</span>}
              </span>
              
              <div className="flex gap-2 flex-wrap shrink-0">
                {isSweeping && (
                  <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border border-amber-300 shrink-0">
                    Mode Sweeping
                  </Badge>
                )}
                {!isSweeping && detailKunjungan?.status_pelayanan === 'mangkir' && (
                  <Badge className="bg-red-100 text-red-700 hover:bg-red-100 border-none shrink-0">Mangkir / Absen</Badge>
                )}
                {isLockedForKader && (
                  <Badge variant="secondary" className="shrink-0 bg-slate-200 text-slate-700 hover:bg-slate-200 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Riwayat Lama
                  </Badge>
                )}
              </div>
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pt-0 sm:pt-0">

        {isLoading || !detailKunjungan ? (
          <div className="flex justify-center items-center h-48">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          </div>
        ) : (
          <>
          {alasanHanyaBaca && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {alasanHanyaBaca}
            </div>
          )}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full mt-2">
            <TabsList className="flex w-full h-auto min-h-[56px] gap-1 p-1 bg-slate-100/80 rounded-xl">
              <TabsTrigger value="meja2" className="flex flex-col flex-1 text-xs py-2 h-full rounded-lg data-[state=active]:text-yellow-700 data-[state=active]:bg-yellow-50">
                <Scale className="h-4 w-4 mb-0.5" />
                <span>Pengukuran</span>
              </TabsTrigger>
              <TabsTrigger value="meja3" className="flex flex-col flex-1 text-xs py-2 h-full rounded-lg data-[state=active]:text-blue-700 data-[state=active]:bg-blue-50">
                <PenTool className="h-4 w-4 mb-0.5" />
                <span>Pencatatan</span>
              </TabsTrigger>
              <TabsTrigger value="meja4" className="flex flex-col flex-1 text-xs py-2 h-full rounded-lg data-[state=active]:text-red-700 data-[state=active]:bg-red-50">
                <Syringe className="h-4 w-4 mb-0.5" />
                <span>Pelayanan</span>
              </TabsTrigger>
              <TabsTrigger value="meja5" className="flex flex-col flex-1 text-xs py-2 h-full rounded-lg data-[state=active]:text-purple-700 data-[state=active]:bg-purple-50">
                <MessageSquareHeart className="h-4 w-4 mb-0.5" />
                <span>Penyuluhan</span>
              </TabsTrigger>
            </TabsList>

            <div className="mt-2 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
              <TabsContent value="meja2" className="m-0 focus-visible:outline-none">
                <div className="flex justify-between items-center border-b pb-2 mb-2">
                  <h3 className="font-semibold text-yellow-800">Langkah 2: Penimbangan &amp; Pengukuran</h3>
                </div>
                <FormMeja2 
                  kunjunganId={kunjungan?.id} 
                  initialData={detailKunjungan}
                  onSuccess={handleStepSuccess}
                  isReadOnly={isReadOnly || (!isLockedForKader && !isSweeping && user?.role !== 'kader')}
                />
              </TabsContent>
              <TabsContent value="meja3" className="m-0 focus-visible:outline-none">
                <div className="flex justify-between items-center border-b pb-2 mb-2">
                  <h3 className="font-semibold text-blue-800">Langkah 3: Pencatatan</h3>
                </div>
                <FormMeja3 
                  kunjunganId={kunjungan.id} 
                  initialData={detailKunjungan}
                  onSuccess={handleStepSuccess}
                  isReadOnly={isReadOnly || (!isLockedForKader && !isSweeping && user?.role !== 'kader')}
                />
              </TabsContent>
              <TabsContent value="meja4" className="m-0 focus-visible:outline-none">
                <div className="flex justify-between items-center border-b pb-2 mb-2">
                  <h3 className="font-semibold text-red-800">Langkah 4: Pelayanan Kesehatan</h3>
                </div>
                <FormMeja4 
                  kunjunganId={kunjungan.id} 
                  initialData={detailKunjungan} 
                  onSuccess={handleStepSuccess}
                  isReadOnly={isReadOnly || (!isLockedForKader && !isSweeping && user?.role === 'kader')}
                />
              </TabsContent>
              <TabsContent value="meja5" className="m-0 focus-visible:outline-none">
                <div className="flex justify-between items-center border-b pb-2 mb-2">
                  <h3 className="font-semibold text-purple-800">Langkah 5: Penyuluhan</h3>
                </div>
                <FormMeja5 
                  kunjunganId={kunjungan.id} 
                  initialData={detailKunjungan} 
                  onSuccess={handleStepSuccess}
                  isReadOnly={isReadOnly || (!isLockedForKader && !isSweeping && user?.role !== 'kader')}
                />
              </TabsContent>
            </div>
          </Tabs>
          </>
        )}
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
};

export default PelayananNifasDrawer;
