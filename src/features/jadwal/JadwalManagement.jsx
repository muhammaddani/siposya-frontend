import { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Loader2,
  Calendar as CalendarIcon,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { toast } from 'sonner';
import { usePosyandu } from '@/hooks/useMasterData';
import { ringkasHasilMassal, pesanGagalMassal } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  startOfWeek, 
  endOfWeek,
  parseISO,
  isBefore,
  startOfToday,
  setMonth,
  setYear,
  getMonth,
  getYear
} from 'date-fns';
import { id as localeID } from 'date-fns/locale';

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
import { MultiSelect } from "@/components/ui/multi-select";
import DialogAlasanTolak from '@/components/DialogAlasanTolak';

const jadwalSchema = z.object({
  posyandu_id: z.union([
    z.string().min(1, "Posyandu wajib dipilih"),
    z.array(z.string()).min(1, "Minimal pilih 1 Posyandu")
  ]),
  tanggal_sesi: z.string().min(1, "Tanggal wajib diisi").refine((val) => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;
    return val >= todayStr;
  }, { message: "Tanggal sesi minimal hari ini" }),
  petugas: z.array(z.any()).optional().transform(v => v ? v.map(Number) : [])
}).superRefine((data, ctx) => {
  const isSingle = !Array.isArray(data.posyandu_id) || data.posyandu_id.length === 1;
  if (isSingle && (!data.petugas || data.petugas.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Minimal pilih 1 Petugas untuk penjadwalan tunggal",
      path: ["petugas"]
    });
  }
});

const JadwalManagement = () => {
  const { user } = useAuth();
  const { data: posyandus = [], isLoading: isPosyandusLoading } = usePosyandu();
  const queryClient = useQueryClient();

  const { data: jadwalResponse, isLoading: isJadwalLoading } = useQuery({
    queryKey: ['jadwal-posyandu', 'all'],
    queryFn: async () => {
      const res = await api.get('/jadwal-posyandu');
      return res.data.data;
    }
  });

  const { data: petugasList = [] } = useQuery({
    queryKey: ['users-petugas-imunisasi'],
    queryFn: async () => {
      const res = await api.get('/master/user?limit=all&role=nakes');
      return res.data.data;
    }
  });

  const jadwals = useMemo(() => jadwalResponse || [], [jadwalResponse]);
  const isLoading = isJadwalLoading || isPosyandusLoading;

  // Calendar State
  const [currentDate, setCurrentDate] = useState(new Date());

  // Day Detail Modal State
  const [dayDetailModalOpen, setDayDetailModalOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);

  // Form State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  
  const isViewOnly = editId ? jadwals.find(j => j.id === editId)?.status !== 'terjadwal' : false;

  // Delete State
  const [deleteId, setDeleteId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { register, control, setValue, handleSubmit: hookFormSubmit, reset, getValues, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(jadwalSchema),
    defaultValues: {
      posyandu_id: [],
      tanggal_sesi: '',
      petugas: []
    }
  });

  const selectedPosyandus = useWatch({ control, name: 'posyandu_id' });
  const selectedTanggalSesi = useWatch({ control, name: 'tanggal_sesi' });
  const selectedPetugas = useWatch({ control, name: 'petugas' });
  
  const isMultiplePosyandu = Array.isArray(selectedPosyandus) ? selectedPosyandus.length > 1 : false;

  const unavailablePetugasIds = useMemo(() => {
    if (!selectedTanggalSesi || !jadwals.length) return [];
    
    const conflictingJadwals = jadwals.filter(j => {
      try {
        const jDate = format(parseISO(j.tanggal_sesi), 'yyyy-MM-dd');
        return jDate === selectedTanggalSesi && 
          j.id !== editId &&
          j.status !== 'selesai' && j.status !== 'dibatalkan' && j.status_acc !== 'ditolak';
      } catch {
        return false;
      }
    });

    const ids = new Set();
    conflictingJadwals.forEach(j => {
      if (j.petugas && Array.isArray(j.petugas)) {
        j.petugas.forEach(p => ids.add(String(p.id)));
      }
    });
    return Array.from(ids);
  }, [selectedTanggalSesi, jadwals, editId]);

  const availablePetugasOptions = useMemo(() => {
    return petugasList
      .filter(p => {
        const isSelected = selectedPetugas?.includes(String(p.id));
        const isUnavailable = unavailablePetugasIds.includes(String(p.id));
        return !isUnavailable || isSelected;
      })
      .map(n => ({ label: n.nama_lengkap, value: String(n.id) }));
  }, [petugasList, unavailablePetugasIds, selectedPetugas]);

  useEffect(() => {
    if (isMultiplePosyandu) {
       setValue('petugas', []);
    }
  }, [isMultiplePosyandu, setValue]);

  const handleOpenDialog = (jadwal = null, presetDate = null) => {
    if (jadwal) {
      setEditId(jadwal.id);
      reset({
        posyandu_id: [String(jadwal.posyandu_id)],
        tanggal_sesi: format(parseISO(jadwal.tanggal_sesi), 'yyyy-MM-dd'),
        petugas: jadwal.petugas ? jadwal.petugas.map(p => String(p.id)) : []
      });
    } else {
      setEditId(null);
      reset({
        posyandu_id: [],
        tanggal_sesi: presetDate ? format(presetDate, 'yyyy-MM-dd') : '',
        petugas: []
      });
    }
    setIsDialogOpen(true);
  };

  const onSubmit = async (data) => {
    try {
      if (editId) {
        // MultiSelect returns array, but backend for edit expects a single string or integer for posyandu_id
        await api.put(`/jadwal-posyandu/${editId}`, { 
            posyandu_id: Array.isArray(data.posyandu_id) ? data.posyandu_id[0] : data.posyandu_id, 
            tanggal_sesi: data.tanggal_sesi,
            petugas: data.petugas
        });
        toast.success('Jadwal Posyandu berhasil diperbarui');
      } else {
        const posyandusData = Array.isArray(data.posyandu_id) ? data.posyandu_id : [data.posyandu_id];
        if (posyandusData.length === 0) {
            toast.error("Silakan pilih minimal 1 Posyandu");
            return;
        }
        // Satu request per posyandu (tanpa endpoint batch): sebagian bisa gagal (mis. sudah ada
        // jadwal di bulan itu). Yang berhasil dilaporkan, yang gagal tetap di form untuk diulang.
        const results = await Promise.allSettled(posyandusData.map(id => api.post('/jadwal-posyandu', { 
            posyandu_id: id, 
            tanggal_sesi: data.tanggal_sesi,
            petugas: data.petugas
        })));
        const labels = posyandusData.map(id => posyandus.find(p => String(p.id) === String(id))?.nama_posyandu ?? `Posyandu #${id}`);
        const { jumlahBerhasil, gagal } = ringkasHasilMassal(results, labels);
        queryClient.invalidateQueries({ queryKey: ['jadwal-posyandu'] });
        queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] }); // BE ikut mengubah jadwal MPASI anaknya

        if (jumlahBerhasil > 0) {
          toast.success(`Jadwal Posyandu berhasil ditambahkan untuk ${jumlahBerhasil} posyandu`);
        }
        if (gagal.length > 0) {
          toast.error(`${gagal.length} posyandu gagal dijadwalkan. ${pesanGagalMassal(gagal)}`, { duration: 10000 });
          setValue('posyandu_id', gagal.map(g => posyandusData[g.index]));
          return;
        }
      }
      setIsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['jadwal-posyandu'] });
      queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] }); // BE ikut mengubah jadwal MPASI anaknya
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan Jadwal');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await api.delete(`/jadwal-posyandu/${deleteId}`);
      toast.success('Jadwal Posyandu berhasil dihapus');
      queryClient.invalidateQueries({ queryKey: ['jadwal-posyandu'] });
      queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] }); // BE ikut mengubah jadwal MPASI anaknya
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menghapus Jadwal');
    } finally {
      setIsDeleting(false);
      setDeleteId(null);
    }
  };

  // Penolakan dari kartu jadwal memakai dialog yang sama dengan Pusat Persetujuan (dulu prompt()).
  const [tolakId, setTolakId] = useState(null);
  const [alasanTolak, setAlasanTolak] = useState('');
  const [menolak, setMenolak] = useState(false);

  const handleApprove = async (id, status, alasan = null) => {
    try {
      await api.patch(`/jadwal-posyandu/${id}/approve`, { status_acc: status, alasan_penolakan: alasan });
      toast.success(`Jadwal Posyandu berhasil ${status === 'disetujui' ? 'disetujui' : 'ditolak'}`);
      queryClient.invalidateQueries({ queryKey: ['jadwal-posyandu'] });
      queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] }); // BE ikut mengubah jadwal MPASI anaknya
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal memproses persetujuan');
      return false;
    }
    return true;
  };

  // Calendar Helpers
  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));

  const handleMonthChange = (val) => setCurrentDate(setMonth(currentDate, parseInt(val)));
  const handleYearChange = (val) => setCurrentDate(setYear(currentDate, parseInt(val)));

  const startDate = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 }); // Start on Monday
  const endDate = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  const weekDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  
  const monthList = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(2024, i, 1);
    return { value: i, label: format(d, 'MMMM', { locale: localeID }) };
  });
  
  const currentYear = getYear(new Date());
  // Base year mulai dari 2021 (5 tahun ke belakang dari 2026). Tahun ke depan selalu +3.
  const startYear = 2021;
  const endYear = currentYear + 3;
  const yearList = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

  const getSchedulesForDay = (day) => {
    return jadwals.filter(j => isSameDay(parseISO(j.tanggal_sesi), day));
  };

  return (
    <div className="max-w-7xl mx-auto w-full p-4 md:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Penjadwalan Posyandu
          </h1>
          <p className="text-sm text-slate-500 mt-1 hidden md:block">Kelola jadwal kegiatan bulanan Posyandu.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-visible">
        {isLoading ? (
            <div className="flex justify-center items-center py-24">
                <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
            </div>
        ) : (
            <div className="p-4 md:p-6">
                <div className="flex flex-row flex-wrap items-center justify-between mb-6 gap-2 sm:gap-4 w-full">
                    <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        <Button variant="outline" size="icon" onClick={prevMonth} className="h-8 w-8 shrink-0">
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        
                        <div className="flex items-center justify-center">
                            <div className="min-w-[104px] md:min-w-[140px] flex justify-start">
                                <Select value={String(getMonth(currentDate))} onValueChange={handleMonthChange}>
                                    <SelectTrigger className="w-auto text-base md:text-lg font-bold border-none shadow-none focus:ring-0 px-1 md:px-2 h-auto hover:bg-slate-50 transition-colors">
                                        <SelectValue>
                                            {(val) => {
                                                const month = monthList.find(m => String(m.value) === val);
                                                return month ? month.label : format(currentDate, 'MMMM', { locale: localeID });
                                            }}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {monthList.map(m => (
                                            <SelectItem key={m.value} value={String(m.value)}>{m.label}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            
                            <div className="min-w-[72px] md:min-w-[92px] flex justify-start">
                                <Select value={String(getYear(currentDate))} onValueChange={handleYearChange}>
                                    <SelectTrigger className="w-auto text-base md:text-lg font-bold border-none shadow-none focus:ring-0 px-1 md:px-2 h-auto hover:bg-slate-50 transition-colors">
                                        <SelectValue>
                                            {(val) => val || getYear(currentDate)}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent className="max-h-[300px]">
                                        {yearList.map(y => (
                                            <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <Button variant="outline" size="icon" onClick={nextMonth} className="h-8 w-8 shrink-0">
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>

                    <div className="flex items-center shrink-0">
                        {(user?.role === 'koordinator_imunisasi') && (
                            <Button onClick={() => handleOpenDialog()} className="bg-teal-600 hover:bg-teal-700 shadow-sm text-white h-9 px-2.5 sm:px-4 shrink-0">
                                <Plus className="h-4 w-4 sm:mr-2" />
                                <span className="hidden sm:inline">Buat Jadwal Baru</span>
                            </Button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                    {/* Header Hari */}
                    {weekDays.map(day => (
                        <div key={day} className="bg-slate-50 py-2 px-1 md:px-2 text-center text-[10px] md:text-xs font-semibold text-slate-500 uppercase tracking-wider">
                            <span className="hidden md:inline">{day}</span>
                            <span className="md:hidden">{day.slice(0,3)}</span>
                        </div>
                    ))}

                    {/* Grid Tanggal */}
                    {calendarDays.map((day, idx) => {
                        const isCurrentMonth = isSameMonth(day, currentDate);
                        const isToday = isSameDay(day, new Date());
                        const daySchedules = getSchedulesForDay(day);

                        return (
                            <div 
                                key={idx} 
                                className={`min-h-[80px] md:min-h-[100px] bg-white p-1 md:p-2 transition-colors
                                    ${!isCurrentMonth ? 'bg-slate-50/50 text-slate-300' : 'text-slate-700'}
                                    ${isToday ? 'bg-teal-50/50' : 'hover:bg-slate-50'}
                                    group relative flex flex-col cursor-pointer
                                `}
                                onClick={(e) => {
                                    // Prevent modal if clicking on a schedule badge
                                    if(e.target.closest('.schedule-badge')) return;
                                    setSelectedDay(day);
                                    setDayDetailModalOpen(true);
                                }}
                            >
                                <div className="flex justify-between items-start">
                                    <span className={`text-xs md:text-sm font-medium w-6 h-6 md:w-7 md:h-7 flex items-center justify-center rounded-full
                                        ${isToday ? 'bg-teal-600 text-white' : ''}
                                    `}>
                                        {format(day, 'd')}
                                    </span>
                                </div>
                                {/* Event indicators */}
                                {daySchedules.length > 0 && (
                                    <div className="mt-auto pt-1 flex flex-wrap gap-1 md:gap-1.5">
                                        {daySchedules.map((schedule, i) => {
                                            let dotColor = 'bg-slate-400';
                                            if (schedule.status_acc === 'ditolak') {
                                                dotColor = 'bg-red-500';
                                            } else if (schedule.status === 'terjadwal' && schedule.status_acc === 'menunggu') {
                                                dotColor = 'bg-orange-500';
                                            } else if (schedule.status === 'terjadwal' && schedule.status_acc === 'disetujui') {
                                                dotColor = 'bg-blue-500';
                                            } else if (schedule.status === 'aktif' && schedule.status_acc === 'disetujui') {
                                                dotColor = 'bg-emerald-500';
                                            } else if (schedule.status === 'selesai' && schedule.status_acc === 'disetujui') {
                                                dotColor = 'bg-slate-500';
                                            } else {
                                                // Fallback defaults
                                                if (schedule.status_acc === 'menunggu') dotColor = 'bg-orange-500';
                                                else if (schedule.status === 'aktif') dotColor = 'bg-emerald-500';
                                                else if (schedule.status === 'terjadwal') dotColor = 'bg-blue-500';
                                            }
                                            
                                            return <span key={`dot-${i}`} className={`w-1.5 h-1.5 md:w-2 md:h-2 rounded-full ${dotColor} ${!isCurrentMonth ? 'opacity-30' : ''}`} title={schedule.posyandu?.nama_posyandu || 'Posyandu'}></span>
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        )}
      </div>

      {/* Dialog Form */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen} disablePointerDismissal={!isViewOnly}>
        <DialogContent className="w-[95vw] sm:max-w-md md:max-w-lg max-h-[90vh] overflow-hidden flex flex-col p-6">
          <DialogHeader>
            <DialogTitle>{isViewOnly ? 'Detail Jadwal Posyandu' : editId ? 'Edit Jadwal Posyandu' : 'Buat Jadwal Posyandu Baru'}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto pr-2 py-2 space-y-4">
            <form onSubmit={hookFormSubmit(onSubmit, () => toast.error('Silakan lengkapi formulir dengan benar.'))} className="space-y-4">
            
            <div className="space-y-2">
              <Label htmlFor="tanggal_sesi">Tanggal Sesi<span className="text-red-500">*</span></Label>
              <Input
                id="tanggal_sesi"
                type="date"
                {...register('tanggal_sesi')}
                disabled={isViewOnly}
              />
              {errors.tanggal_sesi && <p className="text-xs text-red-500">{errors.tanggal_sesi.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Posyandu<span className="text-red-500">*</span></Label>
              {editId ? (
                  <div className="space-y-2">
                    <input type="hidden" {...register('posyandu_id')} />
                    <div className="flex min-h-10 w-full items-center rounded-md border border-slate-300 bg-slate-100 text-slate-500 px-3 text-sm">
                      {posyandus.find(p => String(p.id) === (Array.isArray(getValues('posyandu_id')) ? getValues('posyandu_id')[0] : getValues('posyandu_id')))?.nama_posyandu || 'Memuat...'}
                    </div>
                  </div>
              ) : (
                  <Controller
                    name="posyandu_id"
                    control={control}
                    render={({ field }) => (
                      <MultiSelect
                        options={posyandus.map(n => ({ label: n.nama_posyandu, value: String(n.id) }))}
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        placeholder="Pilih Posyandu..."
                        maxCount={3}
                      />
                    )}
                  />
              )}
              {errors.posyandu_id && <p className="text-xs text-red-500">{errors.posyandu_id.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Petugas</Label>
              {isViewOnly ? (
                  <div className="flex min-h-[40px] w-full items-center rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                      {petugasList.filter(n => getValues('petugas')?.includes(String(n.id))).length > 0 
                          ? petugasList.filter(n => getValues('petugas')?.includes(String(n.id))).map(n => n.nama_lengkap).join(', ')
                          : <span className="text-slate-400 italic">Tidak ada petugas yang ditugaskan</span>
                      }
                  </div>
              ) : isMultiplePosyandu ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex min-h-10 w-full items-center rounded-md border border-slate-300 bg-slate-100 text-slate-400 px-3 text-sm cursor-not-allowed">
                       Penugasan massal dinonaktifkan
                    </div>
                    <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded border border-amber-200">
                       Petugas tidak dapat diatur saat memilih lebih dari satu Posyandu untuk menghindari konflik jadwal Nakes. Silakan atur petugas pada masing-masing jadwal setelah jadwal terbuat.
                    </p>
                  </div>
              ) : (
                  <Controller
                    name="petugas"
                    control={control}
                    render={({ field }) => (
                      <MultiSelect
                        options={availablePetugasOptions}
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        placeholder={availablePetugasOptions.length > 0 ? "Pilih Petugas..." : "Tidak ada petugas tersedia"}
                        maxCount={3}
                      />
                    )}
                  />
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-4 border-t border-slate-100 mt-6">
              <Button type="button" variant="outline" className={isViewOnly ? "w-full" : "w-full sm:w-auto"} onClick={() => setIsDialogOpen(false)}>
                {isViewOnly ? 'Tutup' : 'Batal'}
              </Button>
              {!isViewOnly && (
                <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700">
                  {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  {editId ? 'Simpan Perubahan' : 'Simpan Jadwal'}
                </Button>
              )}
            </div>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      {/* Day Detail Modal */}
      <Dialog open={dayDetailModalOpen} onOpenChange={setDayDetailModalOpen} disablePointerDismissal={false}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] flex flex-col p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-teal-600" />
              {selectedDay ? format(selectedDay, 'EEEE, d MMMM yyyy', { locale: localeID }) : 'Jadwal Posyandu'}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {selectedDay ? format(selectedDay, 'EEEE, d MMMM yyyy', { locale: localeID }) : ''}
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto pr-2 py-4 space-y-3">
            {selectedDay && getSchedulesForDay(selectedDay).length > 0 ? (
                getSchedulesForDay(selectedDay).map(schedule => (
                    <div key={schedule.id} className="border border-slate-200 rounded-lg p-4 bg-slate-50 flex flex-col gap-3">
                        <div className="flex justify-between items-start gap-4">
                            <div className="w-full">
                                <p className="font-semibold text-slate-800">{schedule.posyandu?.nama_posyandu}</p>
                                {schedule.petugas && schedule.petugas.length > 0 && (
                                  <div className="mt-1.5">
                                      <p className="text-[11px] text-slate-500 font-medium mb-0.5">Petugas:</p>
                                      <p className="text-[11px] text-slate-700 leading-relaxed">
                                        {schedule.petugas.map(p => p.nama_lengkap).join(', ')}
                                      </p>
                                  </div>
                                )}
                                <div className="mt-2.5 pt-2.5 border-t border-slate-100/80">
                                  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                                      <p className="text-xs text-slate-500 capitalize">Status: <span className="font-medium text-slate-700">{schedule.status}</span></p>
                                      <p className="text-xs">Persetujuan: <span className={`font-semibold ${schedule.status_acc === 'menunggu' ? 'text-yellow-600' : schedule.status_acc === 'ditolak' ? 'text-red-600' : 'text-emerald-600'}`}>{schedule.status_acc.toUpperCase()}</span></p>
                                  </div>
                                  {schedule.status_acc === 'ditolak' && schedule.alasan_penolakan && (
                                    <div className="mt-1.5">
                                      <p className="text-[11px] text-red-600/80 font-medium mb-0.5">Alasan Penolakan:</p>
                                      <p className="text-xs text-red-600">{schedule.alasan_penolakan}</p>
                                    </div>
                                  )}
                                </div>
                            </div>
                            
                            <div className="flex shrink-0">
                                {(user?.role === 'koordinator_imunisasi') && (
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200" 
                                        onClick={() => setDeleteId(schedule.id)}
                                        disabled={schedule.status !== 'terjadwal'}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                )}
                            </div>
                        </div>

                        {(user?.role === 'koordinator_imunisasi') && (
                            <div className="flex justify-end mt-1">
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="h-8 px-4" 
                                    onClick={() => handleOpenDialog(schedule)}
                                >
                                    <Pencil className="h-3.5 w-3.5 mr-1.5" />
                                    {schedule.status === 'terjadwal' ? 'Edit' : 'Detail'}
                                </Button>
                            </div>
                        )}

                        {user?.role === 'kepala_puskesmas' && schedule.status_acc === 'menunggu' && (
                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 border-dashed">
                                <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50 h-8 px-6" onClick={() => { setAlasanTolak(''); setTolakId(schedule.id); }}>Tolak</Button>
                                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 h-8 px-6" onClick={() => handleApprove(schedule.id, 'disetujui')}>Setujui</Button>
                            </div>
                        )}
                    </div>
                ))
            ) : (
                <div className="text-center py-8 text-slate-500">
                    Belum ada jadwal pada hari ini.
                </div>
            )}
          </div>
          
          {(user?.role === 'koordinator_imunisasi') && (
              <div className="pt-4 flex justify-end border-t border-slate-100">
                 <Button 
                     onClick={() => {
                        handleOpenDialog(null, selectedDay);
                    }} 
                    className="bg-teal-600 hover:bg-teal-700 w-full"
                    disabled={selectedDay ? isBefore(selectedDay, startOfToday()) : false}
                 >
                    <Plus className="h-4 w-4 mr-2" />
                    Tambah Jadwal di Hari Ini
                 </Button>
              </div>
          )}
        </DialogContent>
      </Dialog>

      {/* AlertDialog Delete */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl text-red-600 flex items-center gap-2">
              <Trash2 className="h-5 w-5" /> Konfirmasi Hapus Jadwal
            </AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus jadwal posyandu ini? Data jadwal tidak dapat dikembalikan setelah dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction 
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              variant="destructive"
              disabled={isDeleting}
            >
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Ya, Hapus Jadwal
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <DialogAlasanTolak
        open={tolakId !== null}
        onOpenChange={(open) => { if (!open) setTolakId(null); }}
        alasan={alasanTolak}
        onAlasanChange={setAlasanTolak}
        isSubmitting={menolak}
        onKonfirmasi={async () => {
          setMenolak(true);
          const berhasil = await handleApprove(tolakId, 'ditolak', alasanTolak.trim());
          setMenolak(false);
          if (berhasil) setTolakId(null);
        }}
      />
    </div>
  );
};

export default JadwalManagement;
