import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/axios';
import { useAuth } from '@/hooks/useAuth';
import { usePosyandu } from '@/hooks/useMasterData';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  parseISO,
  getMonth,
  getYear,
  setMonth,
  setYear
} from 'date-fns';
import { id as localeID } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, MapPin, Users, Filter } from 'lucide-react';
import { Button } from "@/components/ui/button";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";


import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';

const KalenderOperasional = () => {
  const { user } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [filterPosyandu, setFilterPosyandu] = useState('all');

  // Detail Modal State
  const [selectedDay, setSelectedDay] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [showFilter, setShowFilter] = useState(false);

  // Queries
  const { data: posyandus = [] } = usePosyandu();
  const globalRoles = ['admin', 'kepala_puskesmas', 'koordinator_imunisasi', 'koordinator_gizi'];
  const availablePosyandus = user && globalRoles.includes(user.role) ? posyandus : (user?.posyandus || []);
  
  // Bidan needs filter if they have > 1 posyandu
  // Kader always has 1 so it's hidden
  // Nakes/petugas_gizi don't need it (they see all in calendar by default anyway since we don't restrict them)
  const showPosyanduFilter = globalRoles.includes(user?.role) || availablePosyandus.length > 1;

  const { data: posyanduSchedules, isLoading: isLoadingPosyandu } = useQuery({
    queryKey: ['jadwal-posyandu'],
    queryFn: () => api.get('/jadwal-posyandu').then(res => res.data.data)
  });

  const { data: mpasiSchedules, isLoading: isLoadingMpasi } = useQuery({
    queryKey: ['jadwal-mpasi'],
    queryFn: () => api.get('/jadwal-mpasi').then(res => res.data.data)
  });

  const isLoading = isLoadingPosyandu || isLoadingMpasi;

  const combinedSchedules = useMemo(() => {
    if (!posyanduSchedules || !mpasiSchedules || !Array.isArray(posyanduSchedules) || !Array.isArray(mpasiSchedules)) return [];

    // Format and combine
    const formattedPosyandu = posyanduSchedules.map(item => ({
      ...item,
      tipe: 'posyandu',
      date: item.tanggal_sesi,
      nama_lokasi: item.posyandu?.nama_posyandu,
      loc_id: item.posyandu_id
    }));

    const formattedMpasi = mpasiSchedules.map(item => ({
      ...item,
      tipe: 'mpasi',
      date: item.jadwal_posyandu?.tanggal_sesi,
      nama_lokasi: item.jadwal_posyandu?.posyandu?.nama_posyandu,
      loc_id: item.jadwal_posyandu?.posyandu_id,
      waktu_buka: item.jadwal_posyandu?.waktu_buka,
      waktu_tutup: item.jadwal_posyandu?.waktu_tutup
    }));

    let combined = [...formattedPosyandu, ...formattedMpasi];

    // Kalender Operasional hanya menampilkan jadwal yang sudah resmi disetujui
    combined = combined.filter(item => item.status_acc === 'disetujui');

    if (filterPosyandu && filterPosyandu !== 'all') {
      combined = combined.filter(item => {
        if (item.tipe === 'posyandu') return String(item.posyandu_id) === filterPosyandu;
        if (item.tipe === 'mpasi') return String(item.jadwal_posyandu?.posyandu_id) === filterPosyandu;
        return true;
      });
    }

    return combined;
  }, [posyanduSchedules, mpasiSchedules, filterPosyandu]);

  // Calendar logic
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 }); // Start Monday
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = eachDayOfInterval({
    start: startDate,
    end: endDate
  });

  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));


  const handleMonthChange = (val) => setCurrentDate(setMonth(currentDate, parseInt(val)));
  const handleYearChange = (val) => setCurrentDate(setYear(currentDate, parseInt(val)));

  const monthList = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(2024, i, 1);
    return { value: i, label: format(d, 'MMMM', { locale: localeID }) };
  });

  const currentYear = getYear(new Date());
  const startYear = 2021;
  const endYear = currentYear + 3;
  const yearList = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

  const getSchedulesForDay = (day) => {
    return combinedSchedules.filter(schedule => {
      if (!schedule.date) return false;
      return isSameDay(parseISO(schedule.date), day);
    });
  };

  const openDayDetails = (day, schedules) => {
    if (schedules.length === 0) return;
    setSelectedDay({ date: day, schedules });
    setModalOpen(true);
  };

  const renderPetugas = (schedule) => {
    if (!schedule) return '-';
    let combined = [...(schedule.petugas || [])];

    // Add bidan_wilayah from posyandu if it's a posyandu schedule
    if (schedule.tipe === 'posyandu' && schedule.posyandu?.users) {
      const bidan = schedule.posyandu.users.filter(u => u.role === 'bidan');
      // Avoid duplicates if bidan is somehow also in petugas (should not happen, but safe)
      const existingIds = new Set(combined.map(p => p.id));
      const newBidan = bidan.filter(b => !existingIds.has(b.id));
      combined = [...newBidan, ...combined];
    }

    if (combined.length === 0) return <span className="text-slate-400 italic">Belum ada petugas</span>;

    const names = combined.map(p => p.nama_lengkap);
    return names.join(', ');
  };

  const formatTime = (timeString) => {
    if (!timeString) return '-';
    if (timeString.includes('T')) return format(parseISO(timeString), 'HH:mm');
    if (timeString.includes(' ')) return timeString.split(' ')[1].substring(0, 5);
    return timeString.substring(0, 5);
  };

  const groupSchedulesByLocation = (schedules) => {
    const grouped = {};
    schedules.forEach(s => {
      const id = s.loc_id;
      if (!grouped[id]) grouped[id] = [];
      grouped[id].push(s);
    });
    return grouped;
  };

  return (
    <div className="max-w-7xl mx-auto w-full p-4 md:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Kalender Operasional</h1>
          <p className="hidden md:block text-sm text-slate-500 mt-1">Pantau jadwal kegiatan terpadu di seluruh lokasi.</p>
        </div>


      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-visible">
        {isLoading ? (
          <div className="flex justify-center items-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
          </div>
        ) : (
          <div className="p-4 md:p-6">
            <div className={`flex flex-col sm:flex-row ${showPosyanduFilter ? 'items-start' : 'items-end'} sm:items-center ${showPosyanduFilter ? 'justify-between' : 'justify-end'} mb-6 gap-4 w-full`}>
              <div className={`flex flex-wrap items-center ${showPosyanduFilter ? 'justify-between' : 'justify-end'} w-full sm:w-auto gap-2`}>
                <div className={`flex items-center ${showPosyanduFilter ? 'justify-start' : 'justify-end'} gap-1 sm:gap-2 w-full sm:w-auto`}>
                  <Button variant="outline" size="icon" onClick={prevMonth} className="h-8 w-8 shrink-0">
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
  
                  <div className="flex items-center justify-center">
                    <div className="min-w-[110px] md:min-w-[140px] flex justify-start">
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
  
                    <div className="min-w-[76px] md:min-w-[92px] flex justify-start">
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
                
                {showPosyanduFilter && (
                  <Button variant="outline" size="sm" onClick={() => setShowFilter(!showFilter)} className="md:hidden shrink-0 h-9 px-3 border-slate-200 bg-white ml-auto">
                    <Filter className="h-4 w-4" />
                  </Button>
                )}
              </div>

              {showPosyanduFilter && (
                <div className={`${showFilter ? 'block' : 'hidden'} md:block w-full sm:w-auto mt-2 sm:mt-0`}>
                  <div className="w-full sm:w-48">
                    <Select value={filterPosyandu} onValueChange={setFilterPosyandu}>
                      <SelectTrigger className="h-9 w-full bg-white focus:ring-teal-500">
                        <SelectValue placeholder="Semua Posyandu">
                          {(val) => {
                            if (!val || val === 'all') return 'Semua Posyandu';
                            return availablePosyandus.find(p => String(p.id) === val)?.nama_posyandu || 'Semua Posyandu';
                          }}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false} align="end">
                        <SelectItem value="all">Semua Posyandu</SelectItem>
                        {availablePosyandus.map(p => (
                          <SelectItem key={p.id} value={String(p.id)}>{p.nama_posyandu}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {/* Header Hari */}
              {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map(day => (
                <div key={day} className="bg-slate-50 py-2 px-1 md:px-2 text-center text-[10px] md:text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <span className="hidden md:inline">{day}</span>
                  <span className="md:hidden">{day.slice(0, 3)}</span>
                </div>
              ))}

              {/* Grid Tanggal */}
              {days.map((day, idx) => {
                const daySchedules = getSchedulesForDay(day);
                const isCurrentMonth = isSameMonth(day, monthStart);
                const isTodayDate = isToday(day);

                return (
                  <div
                    key={idx}
                    className={`min-h-[80px] md:min-h-[100px] bg-white p-1 md:p-2 transition-colors
                                    ${!isCurrentMonth ? 'bg-slate-50/50 text-slate-300' : 'text-slate-700'}
                                    ${isTodayDate ? 'bg-teal-50/50' : 'hover:bg-slate-50'}
                                    group relative flex flex-col cursor-pointer
                                `}
                    onClick={() => openDayDetails(day, daySchedules)}
                  >
                    <div className="flex justify-between items-start">
                      <span className={`text-xs md:text-sm font-medium w-6 h-6 md:w-7 md:h-7 flex items-center justify-center rounded-full
                                        ${isTodayDate ? 'bg-teal-600 text-white' : ''}
                                    `}>
                        {format(day, 'd')}
                      </span>
                      {daySchedules.some(s => s.tipe === 'mpasi') && (
                        <span className={`w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-pink-500 shadow-sm mt-1 ${!isCurrentMonth ? 'opacity-30' : ''}`} title="Ada Monitoring MPASI"></span>
                      )}
                    </div>

                    {/* Event indicators */}
                    {daySchedules.length > 0 && (
                      <div className="mt-auto pt-1 flex flex-wrap gap-1 md:gap-1.5">
                        {Object.values(groupSchedulesByLocation(daySchedules)).map((schedules, i) => {
                          const mainSchedule = schedules.find(s => s.tipe === 'posyandu') || schedules[0];
                          const lokasi = mainSchedule.nama_lokasi;
                          let dotColor = 'bg-slate-400';
                          if (mainSchedule.status === 'aktif') dotColor = 'bg-emerald-500';
                          else if (mainSchedule.status === 'terjadwal') dotColor = 'bg-blue-500';

                          return <span key={`dot-${i}`} className={`w-1.5 h-1.5 md:w-2 md:h-2 rounded-full ${dotColor} ${!isCurrentMonth ? 'opacity-30' : ''}`} title={lokasi}></span>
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

      {/* Day Details Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen} disablePointerDismissal={false}>
        <DialogContent className="w-[95vw] sm:max-w-md max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
              <CalendarIcon className="w-5 h-5 text-teal-600" />
              {selectedDay && format(selectedDay.date, 'EEEE, dd MMMM yyyy', { locale: localeID })}
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto pr-2 space-y-4 py-4">
            {selectedDay && Object.values(groupSchedulesByLocation(selectedDay.schedules)).map((schedules, idx) => {
              const lokasi = schedules[0].nama_lokasi;
              const timeString = schedules[0].waktu_buka
                ? `${formatTime(schedules[0].waktu_buka)} - ${schedules[0].waktu_tutup ? formatTime(schedules[0].waktu_tutup) : 'Selesai'}`
                : 'Belum Dimulai';

              return (
                <div key={idx} className="bg-white border border-slate-200 shadow-sm rounded-xl p-5 mb-4 last:mb-0">
                  <div className="flex flex-row items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 flex items-start gap-2">
                        <MapPin className="w-5 h-5 text-teal-600 shrink-0 mt-1" />
                        <span>{lokasi}</span>
                      </h3>
                      <div className="mt-1.5 ml-7">
                        <span className="inline-flex w-fit text-xs sm:text-sm font-medium text-slate-500 items-center">
                          {timeString}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 mt-0.5 sm:mt-0">
                      {schedules.find(s => s.tipe === 'mpasi') && (
                        <span className="inline-flex items-center rounded-md bg-pink-50 px-2 sm:px-2.5 py-1 text-[10px] sm:text-xs font-semibold text-pink-700 ring-1 ring-inset ring-pink-600/20 shadow-sm">
                          + Monitoring MPASI
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 pt-4 mt-4 border-t border-slate-100 ml-7">
                    {schedules.find(s => s.tipe === 'posyandu') && (
                      <div className="flex items-start gap-2.5">
                        <Users className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5 sm:mb-1">Bidan & Nakes</p>
                          <div className="text-xs sm:text-sm text-slate-900 leading-relaxed">{renderPetugas(schedules.find(s => s.tipe === 'posyandu'))}</div>
                        </div>
                      </div>
                    )}
                    {schedules.find(s => s.tipe === 'mpasi') && (
                      <div className="flex items-start gap-2.5">
                        <Users className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-0.5 sm:mb-1">Petugas Gizi</p>
                          <div className="text-xs sm:text-sm text-slate-900 leading-relaxed">{renderPetugas(schedules.find(s => s.tipe === 'mpasi'))}</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default KalenderOperasional;
