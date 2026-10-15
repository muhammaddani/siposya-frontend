import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PlayCircle, StopCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import useAuthStore from '@/store/authStore';
import api from '@/lib/axios';
import { toast } from 'sonner';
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
import { AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { todayLocal, labelPosyanduPenugasan } from '@/lib/utils';

const PosyanduSessionWidget = () => {
  const { user, activePosyanduId, setActivePosyandu } = useAuthStore();
  const [session, setSession] = useState(null);
  const [scheduledSession, setScheduledSession] = useState(null);
  const [closedSession, setClosedSession] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showForceCloseDialog, setShowForceCloseDialog] = useState(false);
  const [showConfirmCloseDialog, setShowConfirmCloseDialog] = useState(false);
  const [showConfirmReopenDialog, setShowConfirmReopenDialog] = useState(false);
  const [forceCloseData, setForceCloseData] = useState(null);
  const [isExpanded, setIsExpanded] = useState(true);
  // Pemilihan otomatis hanya sekali per tampilan widget; sesudahnya pilihan manual dihormati.
  const sudahPilihOtomatis = useRef(false);
  const queryClient = useQueryClient();

  // Auto-collapse widget if a session is running to save vertical space
  useEffect(() => {
    if (session) {
      setIsExpanded(false);
    } else {
      setIsExpanded(true);
    }
  }, [session]);

  // Pengecekan role akan dilakukan di bawah setelah semua hooks selesai dipanggil.

  const checkCurrentSession = async () => {
    try {
      setLoading(true);
      const res = await api.get('/jadwal-posyandu/current');
      const sessions = res.data.data;

      // tanggal_sesi dikirim BE sebagai 'YYYY-MM-DD' (tanggal kalender lokal)
      const todayString = todayLocal();

      // Pemilihan posyandu aktif (sekali saat widget dibuka):
      // 1. Ada sesi hari ini (aktif, lalu terjadwal hari ini) di salah satu posyandu penugasan
      //    -> pilih posyandu itu, walau sebelumnya memilih yang lain (mis. nakes bertugas di A
      //       tanggal 5 dan B tanggal 20: tanggal 20 otomatis pindah ke B).
      // 2. Tidak ada sesi hari ini -> pertahankan pilihan terakhir; bila belum ada dan hanya
      //    satu posyandu, pilih posyandu itu.
      // Pilihan yang bukan lagi penugasan user (mis. ganti bulan) sudah dikosongkan di useAuth.
      let targetId = activePosyanduId;
      const penugasanIds = (user?.posyandus || []).map(p => p.id);
      if (!sudahPilihOtomatis.current && penugasanIds.length > 0) {
        sudahPilihOtomatis.current = true;
        const sesiHariIni =
          sessions.find(s => s.status === 'aktif' && penugasanIds.includes(s.posyandu_id)) ||
          sessions.find(s => s.status === 'terjadwal' && s.tanggal_sesi.startsWith(todayString) && penugasanIds.includes(s.posyandu_id));

        if (sesiHariIni && sesiHariIni.posyandu_id !== targetId) {
          targetId = sesiHariIni.posyandu_id;
          setActivePosyandu(targetId);
        } else if (!targetId && penugasanIds.length === 1) {
          targetId = penugasanIds[0];
          setActivePosyandu(targetId);
        }
      }

      if (targetId) {
        const activeForThis = sessions.find(s => s.posyandu_id === targetId && s.status === 'aktif');
        setSession(activeForThis || null);

        const scheduledForToday = sessions.find(s =>
          s.posyandu_id === targetId &&
          s.status === 'terjadwal' &&
          s.tanggal_sesi.startsWith(todayString)
        );
        setScheduledSession(scheduledForToday || null);

        const closedForToday = sessions.find(s =>
          s.posyandu_id === targetId &&
          s.status === 'selesai' &&
          s.tanggal_sesi.startsWith(todayString)
        );
        setClosedSession(closedForToday || null);
      } else {
        setSession(null);
        setScheduledSession(null);
        setClosedSession(null);
      }
    } catch (error) {
      console.error('Gagal mengecek sesi:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkCurrentSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePosyanduId]);

  const targetPosyanduId = activePosyanduId;

  const handleStartSession = async () => {
    if (!targetPosyanduId) return;
    try {
      setLoading(true);
      const res = await api.post('/jadwal-posyandu/start', { posyandu_id: targetPosyanduId });
      setSession(res.data.data);
      queryClient.invalidateQueries({ queryKey: ['antrean'] });
      queryClient.invalidateQueries({ queryKey: ['jadwal-posyandu'] });
      toast.success(res.data.message || 'Sesi berhasil dibuka.');
      // Muat ulang status dari server agar label & tombol (mis. "Buka Kembali") tidak basi.
      await checkCurrentSession();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal membuka sesi.');
    } finally {
      setLoading(false);
    }
  };

  const handleCloseSession = async (force = false) => {
    if (!targetPosyanduId) return;

    try {
      setLoading(true);
      const res = await api.post('/jadwal-posyandu/close', {
        posyandu_id: targetPosyanduId,
        force: force
      });
      setSession(null);
      setShowForceCloseDialog(false);
      setForceCloseData(null);
      queryClient.invalidateQueries({ queryKey: ['antrean'] });
      queryClient.invalidateQueries({ queryKey: ['jadwal-posyandu'] });
      toast.info(res.data.message || 'Sesi berhasil ditutup.');
      await checkCurrentSession();
    } catch (error) {
      if (error.response?.status === 409 && error.response?.data?.active_visits) {
        setForceCloseData(error.response.data);
        setShowForceCloseDialog(true);
      } else {
        toast.error(error.response?.data?.message || 'Gagal menutup sesi.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Sembunyikan sepenuhnya HANYA untuk role manajerial (karena mereka tidak buka/tutup sesi harian)
  const isGlobalRole = ['kepala_puskesmas', 'admin', 'koordinator_imunisasi', 'koordinator_gizi'].includes(user?.role);
  if (isGlobalRole) return null;

  const hasPosyandu = user?.posyandus && user.posyandus.length > 0;

  return (
    <div className="bg-slate-50/50 border border-slate-200/50 rounded-xl overflow-hidden transition-all duration-300">
      <div className="flex flex-col">
        {/* Header Accordion (Always Visible) */}
        <div
          className={`flex items-center justify-between gap-3 md:gap-4 py-2.5 px-3 md:py-3 md:px-4 cursor-pointer hover:bg-slate-100/80 transition-colors ${isExpanded ? 'border-b border-slate-200/50 bg-slate-100/50' : ''}`}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
            {!hasPosyandu ? (
              <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
            ) : session ? (
              <span className="relative flex h-3 w-3 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
            ) : closedSession ? (
              <span className="h-3 w-3 rounded-full bg-slate-500 shrink-0"></span>
            ) : scheduledSession ? (
              <span className="h-3 w-3 rounded-full bg-blue-500 shrink-0"></span>
            ) : (
              <span className="h-3 w-3 rounded-full bg-slate-300 shrink-0"></span>
            )}
            <span className="font-medium md:font-semibold text-slate-700 md:text-slate-800 text-xs md:text-sm truncate">
              {!hasPosyandu
                ? 'Belum Ada Penugasan'
                : session
                  ? 'Sesi Sedang Berjalan'
                  : closedSession
                    ? 'Sesi Ditutup'
                    : scheduledSession
                      ? (user?.role === 'bidan' ? 'Sesi Siap Dibuka' : 'Sesi Belum Dibuka')
                      : 'Tidak Ada Jadwal Hari Ini'}
              <span className="font-normal text-slate-500 ml-1">
                {activePosyanduId ? `— ${user?.posyandus?.find(p => parseInt(p.id) === parseInt(activePosyanduId))?.nama_posyandu?.replace(/^Posyandu\s+/i, '') || 'Memuat...'}` : ''}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-500 shrink-0">
            <span className="text-xs font-medium hidden sm:inline">{isExpanded ? 'Tutup' : 'Ubah / Kelola'}</span>
            <div className="bg-slate-200/50 md:bg-transparent rounded-full p-1 md:p-0">
              {isExpanded ? <ChevronUp className="w-4 h-4 md:w-4 md:h-4 stroke-[2.5px] text-slate-700" /> : <ChevronDown className="w-4 h-4 md:w-4 md:h-4 stroke-[2.5px] text-slate-700" />}
            </div>
          </div>
        </div>

        {/* Expanded Content (The Controls) */}
        {isExpanded && (
          <div className="flex flex-wrap items-center justify-between p-3 px-4 bg-white gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
            {/* Bagian Kiri / Atas di Mobile: Sesi Posyandu Dropdown */}
            <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-between md:justify-start">
              <h3 className="text-sm font-semibold text-slate-800">Pilih Posyandu:</h3>
              <Select
                value={String(activePosyanduId || '')}
                onValueChange={(val) => setActivePosyandu(parseInt(val))}
                disabled={!hasPosyandu}
              >
                <SelectTrigger className="h-8 bg-slate-50 border-slate-300 shadow-sm text-xs font-semibold text-slate-800 focus:ring-teal-500 w-auto min-w-[140px] max-w-full">
                  <SelectValue placeholder={hasPosyandu ? "Pilih Posyandu" : "Tidak ada jadwal"}>
                    {(val) => {
                      if (!hasPosyandu) return 'Tidak ada jadwal aktif';
                      if (!val) return 'Pilih Posyandu';
                      return labelPosyanduPenugasan(user?.posyandus?.find(p => String(p.id) === val)) || 'Pilih Posyandu';
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="start">
                  {user?.posyandus?.map(p => (
                    <SelectItem key={p.id} value={String(p.id)}>{labelPosyanduPenugasan(p)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Bagian Kanan / Bawah di Mobile: Action Button */}
            <div className="flex w-full md:w-auto mt-1 md:mt-0">
              {/* Action Button */}
              {user?.role === 'bidan' && (
                <>
                  {session ? (
                    <Button
                      onClick={() => setShowConfirmCloseDialog(true)}
                      disabled={loading}
                      className="bg-rose-600 hover:bg-rose-700 text-white font-semibold shadow-md shadow-rose-600/20 transition-all px-3 py-1.5 h-auto text-xs md:text-sm shrink-0 w-full md:w-auto"
                    >
                      <StopCircle className="w-4 h-4 md:w-5 md:h-5 mr-1 md:mr-2" />
                      Akhiri Sesi
                    </Button>
                  ) : (
                    <Button
                      onClick={() => (closedSession ? setShowConfirmReopenDialog(true) : handleStartSession())}
                      disabled={loading || !hasPosyandu || (!scheduledSession && !closedSession)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed px-3 py-1.5 h-auto text-xs md:text-sm shrink-0 w-full md:w-auto"
                    >
                      <PlayCircle className="w-4 h-4 md:w-5 md:h-5 mr-1 md:mr-2" />
                      {closedSession ? 'Buka Kembali Sesi' : 'Mulai Sesi'}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dialog Konfirmasi Buka Kembali Sesi */}
      <AlertDialog open={showConfirmReopenDialog} onOpenChange={setShowConfirmReopenDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-slate-800">
              <AlertCircle className="w-5 h-5 text-amber-500" />
              Buka Kembali Sesi Posyandu?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base text-slate-600">
              Sasaran yang tadi tercatat tidak hadir akan kembali bisa dilayani di sesi ini. Antrean yang belum
              selesai dipulihkan, dan data sweeping yang sudah diisi tetap tersimpan. Catatan ketidakhadiran
              dibuat ulang saat sesi ditutup lagi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                setShowConfirmReopenDialog(false);
                handleStartSession();
              }}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Ya, Buka Kembali
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog Konfirmasi Normal */}
      <AlertDialog open={showConfirmCloseDialog} onOpenChange={setShowConfirmCloseDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-slate-800">
              <AlertCircle className="w-5 h-5 text-rose-500" />
              Tutup Sesi Posyandu?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base text-slate-600">
              Apakah Anda yakin ingin mengakhiri sesi Posyandu hari ini?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                setShowConfirmCloseDialog(false);
                handleCloseSession(false);
              }}
              disabled={loading}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Ya, Akhiri Sesi
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showForceCloseDialog} onOpenChange={setShowForceCloseDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-rose-600">
              <AlertCircle className="w-5 h-5" />
              Peringatan: Kunjungan Menggantung
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base text-slate-700 font-medium leading-relaxed whitespace-pre-wrap">
              {forceCloseData?.message}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleCloseSession(true);
              }}
              disabled={loading}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Ya, Tutup Paksa Semuanya
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PosyanduSessionWidget;
