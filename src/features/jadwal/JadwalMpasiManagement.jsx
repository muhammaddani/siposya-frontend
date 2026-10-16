import { useState } from 'react';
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
  setMonth,
  setYear,
  getMonth,
  getYear
} from 'date-fns';
import { id as localeID } from 'date-fns/locale';

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { MultiSelect } from "@/components/ui/multi-select";
import DialogAlasanTolak from '@/components/DialogAlasanTolak';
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
import { parseDate, samaTriwulan } from '@/lib/utils';

const jadwalSchema = z.object({
  jadwal_posyandu_id: z.string().min(1, "Jadwal Induk wajib dipilih"),
  petugas: z.array(z.any()).min(1, "Minimal pilih 1 Petugas Gizi").transform(v => v ? v.map(Number) : [])
});

const JadwalMpasiManagement = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: jadwalMpasiResponse, isLoading: isMpasiLoading } = useQuery({
    queryKey: ['jadwal-mpasi', 'all'],
    queryFn: async () => {
      const res = await api.get('/jadwal-mpasi');
      return res.data.data;
    }
  });

  const { data: jadwalPosyanduResponse, isLoading: isPosyanduLoading } = useQuery({
    queryKey: ['jadwal-posyandu', 'all'],
    queryFn: async () => {
      const res = await api.get('/jadwal-posyandu');
      return res.data.data;
    }
  });

  const { data: petugasList = [] } = useQuery({
    queryKey: ['users-petugas-gizi'],
    queryFn: async () => {
      const res = await api.get('/master/user?limit=all&role=petugas_gizi');
      return res.data.data;
    }
  });

  const jadwalMpasis = jadwalMpasiResponse || [];
  const jadwalPosyandus = jadwalPosyanduResponse || [];
  const isLoading = isMpasiLoading || isPosyanduLoading;

  // Calendar State
  const [currentDate, setCurrentDate] = useState(new Date());

  // Day Detail Modal State
  const [dayDetailModalOpen, setDayDetailModalOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);

  // Form State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editId, setEditId] = useState(null);

  const isViewOnly = editId ? jadwalMpasis.find(j => j.id === editId)?.jadwal_posyandu?.status !== 'terjadwal' : false;

  // Delete State
  const [deleteId, setDeleteId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { register, control, handleSubmit: hookFormSubmit, reset, getValues, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(jadwalSchema),
    defaultValues: {
      jadwal_posyandu_id: '',
      petugas: []
    }
  });

  const handleOpenDialog = (mpasi = null, presetDate = null) => {
    setDayDetailModalOpen(false); 
    if (mpasi) {
      setEditId(mpasi.id);
      reset({
        jadwal_posyandu_id: String(mpasi.jadwal_posyandu_id),
        petugas: mpasi.petugas ? mpasi.petugas.map(p => String(p.id)) : []
      });
    } else {
      setEditId(null);
      
      // Auto select first available if opened from calendar
      let defaultPosyanduId = '';
      if (presetDate) {
         const posyanduAtDate = jadwalPosyandus.find(jp => isSameDay(parseISO(jp.tanggal_sesi), presetDate) && jp.status === 'terjadwal');
         if (posyanduAtDate) defaultPosyanduId = String(posyanduAtDate.id);
      }

      reset({
        jadwal_posyandu_id: defaultPosyanduId,
        petugas: []
      });
    }
    setIsDialogOpen(true);
  };

  const onSubmit = async (data) => {
    try {
      if (editId) {
        await api.put(`/jadwal-mpasi/${editId}`, { 
            petugas: data.petugas
        });
        toast.success('Jadwal Monitoring MPASI berhasil diperbarui');
      } else {
        await api.post('/jadwal-mpasi', { 
            jadwal_posyandu_id: data.jadwal_posyandu_id, 
            petugas: data.petugas
        });
        toast.success(`Jadwal Monitoring MPASI berhasil diajukan`);
      }
      setIsDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gagal menyimpan Jadwal');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await api.delete(`/jadwal-mpasi/${deleteId}`);
      toast.success('Jadwal MPASI berhasil dihapus');
      queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] });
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
      await api.patch(`/jadwal-mpasi/${id}/approve`, { status_acc: status, alasan_penolakan: alasan });
      toast.success(`Jadwal MPASI berhasil ${status === 'disetujui' ? 'disetujui' : 'ditolak'}`);
      queryClient.invalidateQueries({ queryKey: ['jadwal-mpasi'] });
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

  const startDate = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
  const endDate = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  const weekDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  
  const monthList = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(2024, i, 1);
    return { value: i, label: format(d, 'MMMM', { locale: localeID }) };
  });
  
  const currentYear = getYear(new Date());
  const startYear = 2021;
  const endYear = currentYear + 3;
  const yearList = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

  const getSchedulesForDay = (day) => {
    return jadwalMpasis.filter(j => isSameDay(parseISO(j.jadwal_posyandu.tanggal_sesi), day));
  };

  const getAvailablePosyandus = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return jadwalPosyandus.filter(jp => {
        const sessionDate = parseDate(jp.tanggal_sesi);
        const isFutureOrToday = sessionDate >= today;
        
        const isValid = jp.status === 'terjadwal' && jp.status_acc !== 'ditolak' && isFutureOrToday;
        // Satu jadwal MPASI per posyandu per triwulan kalender (bulan bebas), sama dengan BE.
        const triwulanTerisi = jadwalMpasis.some(jm => jm.id !== editId && jm.jadwal_posyandu
          && String(jm.jadwal_posyandu.posyandu_id) === String(jp.posyandu_id)
          && samaTriwulan(jm.jadwal_posyandu.tanggal_sesi, jp.tanggal_sesi));
        return isValid && !triwulanTerisi;
    }).sort((a, b) => new Date(a.tanggal_sesi) - new Date(b.tanggal_sesi));
  };

  const selectedPosyanduId = useWatch({ control, name: 'jadwal_posyandu_id' });
  
  const getAvailablePetugasGizi = () => {
      const selectedDate = selectedPosyanduId ? jadwalPosyandus.find(jp => String(jp.id) === String(selectedPosyanduId))?.tanggal_sesi : null;
      if (!selectedDate) return petugasList;
      
      const busyPetugasIds = new Set();
      
      // Cek petugas yang sudah bertugas di jadwal MPASI lain pada tanggal yang sama
      jadwalMpasis.forEach(jm => {
          if (jm.id === editId) return; 
          if (jm.jadwal_posyandu && isSameDay(parseISO(jm.jadwal_posyandu.tanggal_sesi), parseISO(selectedDate))) {
              if (jm.petugas) jm.petugas.forEach(p => busyPetugasIds.add(p.id));
          }
      });
      
      // Cek petugas yang ditugaskan ke posyandu umum pada hari tersebut
      jadwalPosyandus.forEach(jp => {
          if (isSameDay(parseISO(jp.tanggal_sesi), parseISO(selectedDate))) {
              if (jp.petugas) jp.petugas.forEach(p => busyPetugasIds.add(p.id));
          }
      });

      return petugasList.filter(p => !busyPetugasIds.has(p.id));
  };

  return (
    <div className="max-w-7xl mx-auto w-full p-4 md:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Penjadwalan MPASI
          </h1>
          <p className="text-sm text-slate-500 mt-1 hidden md:block">Kelola jadwal monitoring MPASI berdasarkan jadwal posyandu induk.</p>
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
                        {(user?.role === 'koordinator_gizi') && (
                            <Button onClick={() => handleOpenDialog()} className="bg-teal-600 hover:bg-teal-700 shadow-sm text-white h-9 px-2.5 sm:px-4 shrink-0">
                                <Plus className="h-4 w-4 sm:mr-2" />
                                <span className="hidden sm:inline">Tambah Jadwal MPASI</span>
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
                                            const parentStatus = schedule.jadwal_posyandu?.status;
                                            let dotColor = 'bg-slate-400';
                                            if (schedule.status_acc === 'ditolak') {
                                                dotColor = 'bg-red-500';
                                            } else if (parentStatus === 'terjadwal' && schedule.status_acc === 'menunggu') {
                                                dotColor = 'bg-orange-500';
                                            } else if (parentStatus === 'terjadwal' && schedule.status_acc === 'disetujui') {
                                                dotColor = 'bg-blue-500';
                                            } else if (parentStatus === 'aktif' && schedule.status_acc === 'disetujui') {
                                                dotColor = 'bg-emerald-500';
                                            } else if (parentStatus === 'selesai' && schedule.status_acc === 'disetujui') {
                                                dotColor = 'bg-slate-500';
                                            } else {
                                                // Fallback defaults
                                                if (schedule.status_acc === 'menunggu') dotColor = 'bg-orange-500';
                                                else if (schedule.status_acc === 'disetujui') dotColor = 'bg-emerald-500';
                                            }
                                            
                                            return <span key={`dot-${i}`} className={`w-1.5 h-1.5 md:w-2 md:h-2 rounded-full ${dotColor} ${!isCurrentMonth ? 'opacity-30' : ''}`} title={schedule.jadwal_posyandu?.posyandu?.nama_posyandu || 'Posyandu'}></span>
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
            <DialogTitle>{isViewOnly ? 'Detail Jadwal MPASI' : editId ? 'Edit Jadwal MPASI' : 'Buat Jadwal MPASI Baru'}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto pr-2 py-2 space-y-4">
            <form onSubmit={hookFormSubmit(onSubmit, () => toast.error('Silakan lengkapi formulir dengan benar.'))} className="space-y-4">
            
            <div className="space-y-2">
              <Label>Sesi Posyandu<span className="text-red-500">*</span></Label>
              {editId ? (
                <div className="space-y-2">
                  <input type="hidden" {...register('jadwal_posyandu_id')} />
                  <div className="flex h-10 w-full items-center rounded-md border border-slate-300 bg-slate-100 text-slate-500 px-3 text-sm">
                    {(() => {
                       const jadwal = jadwalMpasis.find(j => j.id === editId);
                       if (jadwal && jadwal.jadwal_posyandu) {
                           return `${jadwal.jadwal_posyandu.posyandu?.nama_posyandu} - ${format(parseISO(jadwal.jadwal_posyandu.tanggal_sesi), 'dd MMMM yyyy', { locale: localeID })}`;
                       }
                       return 'Memuat...';
                    })()}
                  </div>
                </div>
              ) : (
                <select
                  id="jadwal_posyandu_id"
                  {...register('jadwal_posyandu_id')}
                  className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none"
                >
                  <option value="" disabled>Pilih Jadwal Posyandu...</option>
                  {getAvailablePosyandus().map(n => (
                    <option key={n.id} value={String(n.id)}>
                      {n.posyandu?.nama_posyandu} - {format(parseISO(n.tanggal_sesi), 'dd MMM yyyy', { locale: localeID })}
                    </option>
                  ))}
                </select>
              )}
              {!editId && !isViewOnly && (
                <p className="text-xs text-slate-500">Monitoring MPASI boleh di bulan mana pun, sekali per triwulan kalender. Sesi posyandu yang triwulannya sudah memiliki jadwal MPASI tidak ditampilkan.</p>
              )}
              {errors.jadwal_posyandu_id && <p className="text-xs text-red-500">{errors.jadwal_posyandu_id.message}</p>}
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
              ) : (
                  <Controller
                    name="petugas"
                    control={control}
                    render={({ field }) => (
                      <MultiSelect
                        options={getAvailablePetugasGizi().map(n => ({ label: n.nama_lengkap, value: String(n.id) }))}
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        placeholder="Pilih Petugas Gizi..."
                        maxCount={3}
                      />
                    )}
                  />
              )}
              {errors.petugas && <p className="text-xs text-red-500">{errors.petugas.message}</p>}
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
              {selectedDay ? format(selectedDay, 'EEEE, d MMMM yyyy', { locale: localeID }) : 'Monitoring MPASI'}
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
                                <p className="font-semibold text-slate-800">{schedule.jadwal_posyandu?.posyandu?.nama_posyandu}</p>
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
                                      <p className="text-xs text-slate-500 capitalize">Status Posyandu: <span className="font-medium text-slate-700">{schedule.jadwal_posyandu?.status || '-'}</span></p>
                                      <p className="text-xs">Persetujuan MPASI: <span className={`font-semibold ${schedule.status_acc === 'menunggu' ? 'text-yellow-600' : schedule.status_acc === 'ditolak' ? 'text-red-600' : 'text-emerald-600'}`}>{schedule.status_acc.toUpperCase()}</span></p>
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
                                {(user?.role === 'koordinator_gizi') && (
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200" 
                                        onClick={() => setDeleteId(schedule.id)}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                )}
                            </div>
                        </div>

                        {(user?.role === 'koordinator_gizi') && (
                            <div className="flex justify-end mt-1">
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="h-8 px-4" 
                                    onClick={() => handleOpenDialog(schedule)}
                                >
                                    <Pencil className="h-3.5 w-3.5 mr-1.5" />
                                    {schedule.jadwal_posyandu?.status === 'terjadwal' ? 'Edit' : 'Detail'}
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
                    Belum ada jadwal MPASI pada hari ini.
                </div>
            )}
          </div>
          

        </DialogContent>
      </Dialog>

      {/* AlertDialog Delete */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl text-red-600 flex items-center gap-2">
              <Trash2 className="h-5 w-5" /> Konfirmasi Hapus Jadwal MPASI
            </AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus jadwal MPASI ini? 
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

export default JadwalMpasiManagement;
