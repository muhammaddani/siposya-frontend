import { useState, useMemo, useEffect } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { TrendingUp, Users, Loader2, Filter } from 'lucide-react';
import api from '@/lib/axios';
import { usePosyandu } from '@/hooks/useMasterData';
import { useAuth } from '@/hooks/useAuth';

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Sama dengan validasi BE (DashboardController: min 2000, max 2050).
const TAHUN_MIN = 2000;
const TAHUN_MAX = 2050;

const KinerjaSection = () => {
  const currentDate = new Date();
  const [bulan, setBulan] = useState(currentDate.getMonth() + 1);
  const [tahun, setTahun] = useState(currentDate.getFullYear());
  // Isi kotak tahun yang sedang diketik; query hanya memakai `tahun` yang sudah valid
  // (nilai antara seperti "202" tidak dikirim ke server).
  const [tahunInput, setTahunInput] = useState(String(currentDate.getFullYear()));
  const [posyanduId, setPosyanduId] = useState('all');
  const [showFilter, setShowFilter] = useState(false);

  const { user } = useAuth();
  const { data: posyandus = [] } = usePosyandu();

  const availablePosyandus = useMemo(() => {
    return ['kepala_puskesmas', 'koordinator_imunisasi', 'koordinator_gizi'].includes(user?.role) 
      ? posyandus 
      : (user?.posyandus || []);
  }, [user?.role, user?.posyandus, posyandus]);

  useEffect(() => {
    if (availablePosyandus.length === 1 && posyanduId === 'all') {
      setPosyanduId(availablePosyandus[0].id.toString());
    }
  }, [availablePosyandus, posyanduId]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', 'kinerja', bulan, tahun, posyanduId],
    queryFn: async () => {
      const response = await api.get('/dashboard/kinerja-posyandu', {
        params: { bulan, tahun, posyandu_id: posyanduId === 'all' ? undefined : posyanduId }
      });
      return response.data.data;
    },
    staleTime: 5 * 60 * 1000, // Cache valid selama 5 menit
    // Pertahankan data lama saat filter berganti, agar filter tidak ter-unmount oleh spinner.
    placeholderData: keepPreviousData,
  });

  const handleTahunChange = (value) => {
    setTahunInput(value);
    const n = Number(value);
    if (/^\d{4}$/.test(value) && n >= TAHUN_MIN && n <= TAHUN_MAX) setTahun(n);
  };

  if (isLoading) {
    return (
      <Card className="h-full min-h-[400px] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </Card>
    );
  }

  if (!data) {
    return (
      <Card className="h-full min-h-[200px] flex items-center justify-center p-6 text-sm text-slate-500">
        {isError ? 'Gagal memuat kinerja posyandu. Muat ulang halaman untuk mencoba lagi.' : 'Data kinerja belum tersedia.'}
      </Card>
    );
  }

  // Siapkan data untuk Recharts
  const chartData = [
    {
      name: 'Balita',
      Sasaran: data.balita.sasaran_s,
      Hadir: data.balita.datang_d,
      Persentase: data.balita.persentase_kehadiran,
    },
    {
      name: 'Ibu Hamil',
      Sasaran: data.ibu_hamil.sasaran_s,
      Hadir: data.ibu_hamil.datang_d,
      Persentase: data.ibu_hamil.persentase_kehadiran,
    },
    {
      name: 'Ibu Nifas',
      Sasaran: data.ibu_nifas?.sasaran_s || 0,
      Hadir: data.ibu_nifas?.datang_d || 0,
      Persentase: data.ibu_nifas?.persentase_kehadiran || 0,
    }
  ];

  // CustomTooltip moved outside below

  return (
    <div className="space-y-4">
      <div className="flex flex-col xl:flex-row justify-between xl:items-center gap-3 mb-2">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-semibold text-slate-800">Ringkasan Kinerja</h3>
          <Button variant="outline" size="sm" onClick={() => setShowFilter(!showFilter)} className="sm:hidden h-8 px-2">
            <Filter className="h-4 w-4" />
          </Button>
        </div>
        <div className={`${showFilter ? 'flex' : 'hidden'} sm:flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full xl:w-auto`}>
          {availablePosyandus.length > 0 && (
            <Select value={posyanduId} onValueChange={(val) => setPosyanduId(val)}>
              <SelectTrigger className="h-9 w-full sm:w-auto sm:min-w-[250px] sm:max-w-[350px] bg-white focus:ring-teal-500">
                <SelectValue placeholder="Semua Posyandu">
                  {(val) => {
                    if (!val || val === 'all') return 'Semua Posyandu';
                    return availablePosyandus.find(p => String(p.id) === val)?.nama_posyandu || 'Semua Posyandu';
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} align="start">
                {availablePosyandus.length > 1 && <SelectItem value="all">Semua Posyandu</SelectItem>}
                {availablePosyandus.map(p => (
                  <SelectItem key={p.id} value={String(p.id)}>{p.nama_posyandu}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Select value={String(bulan)} onValueChange={(val) => setBulan(Number(val))}>
              <SelectTrigger className="h-9 flex-1 sm:flex-none w-[140px] bg-white focus:ring-teal-500">
                <SelectValue placeholder="Bulan">
                  {(val) => {
                    if (!val) return 'Bulan';
                    return new Date(0, Number(val) - 1).toLocaleString('id-ID', { month: 'long' });
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} align="start">
                {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                  <SelectItem key={m} value={String(m)}>
                    {new Date(0, m - 1).toLocaleString('id-ID', { month: 'long' })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input 
              type="number" 
              min={TAHUN_MIN}
              max={TAHUN_MAX}
              className="h-9 w-24 shrink-0 rounded-lg border border-input bg-white px-3 py-1 text-sm outline-none transition-colors focus:border-teal-500 focus:ring-2 focus:ring-teal-500"
              value={tahunInput}
              onChange={(e) => handleTahunChange(e.target.value)}
              onBlur={() => setTahunInput(String(tahun))}
            />
          </div>
        </div>
      </div>

      {/* Kartu Ringkasan Atas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 border-l-4 border-l-teal-500 p-3 md:p-4 flex flex-col gap-1 md:gap-2">
          <div className="text-xs md:text-sm font-medium text-slate-500 flex justify-between items-center">
            Partisipasi Balita (D/S)
            <Users className="h-3.5 w-3.5 md:h-4 md:w-4 text-teal-500" />
          </div>
          <div>
            <div className="text-xl md:text-2xl font-bold text-slate-800">{data.balita.persentase_kehadiran}%</div>
            <p className="text-xs text-slate-500 mt-1 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-500" />
              {data.balita.datang_d} terdata dari {data.balita.sasaran_s} sasaran
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 border-l-4 border-l-pink-600 p-3 md:p-4 flex flex-col gap-1 md:gap-2">
          <div className="text-xs md:text-sm font-medium text-slate-500 flex justify-between items-center">
            Partisipasi Ibu Hamil (D/S)
            <Users className="h-3.5 w-3.5 md:h-4 md:w-4 text-pink-600" />
          </div>
          <div>
            <div className="text-xl md:text-2xl font-bold text-slate-800">{data.ibu_hamil.persentase_kehadiran}%</div>
            <p className="text-xs text-slate-500 mt-1 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-500" />
              {data.ibu_hamil.datang_d} terdata dari {data.ibu_hamil.sasaran_s} sasaran
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 border-l-4 border-l-purple-500 p-3 md:p-4 flex flex-col gap-1 md:gap-2">
          <div className="text-xs md:text-sm font-medium text-slate-500 flex justify-between items-center">
            Partisipasi Ibu Nifas (D/S)
            <Users className="h-3.5 w-3.5 md:h-4 md:w-4 text-purple-500" />
          </div>
          <div>
            <div className="text-xl md:text-2xl font-bold text-slate-800">{data.ibu_nifas?.persentase_kehadiran || 0}%</div>
            <p className="text-xs text-slate-500 mt-1 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-green-500" />
              {data.ibu_nifas?.datang_d || 0} terdata dari {data.ibu_nifas?.sasaran_s || 0} sasaran
            </p>
          </div>
        </div>
      </div>

      {/* Grafik Batang */}
      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Grafik Kinerja D/S</CardTitle>
            </div>
            <Badge variant="outline" className="bg-slate-50">Bulan {data.periode.bulan}/{data.periode.tahun}</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-3 md:p-6 pt-0">
          <div className="h-[240px] md:h-[280px] lg:h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 20, right: 30, left: 0, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="splitColor" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="33.33%" stopColor="#0d9488" />
                    <stop offset="33.33%" stopColor="#db2777" />
                    <stop offset="66.67%" stopColor="#db2777" />
                    <stop offset="66.67%" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f1f5f9' }} />
                <Legend wrapperStyle={{ paddingTop: '20px' }} />
                <Bar dataKey="Sasaran" fill="#cbd5e1" radius={[4, 4, 0, 0]} name="Total Sasaran (S)" maxBarSize={60} />
                <Bar dataKey="Hadir" fill="url(#splitColor)" radius={[4, 4, 0, 0]} name="Partisipasi (D)" maxBarSize={60}>
                  {
                    chartData.map((entry, index) => {
                      let color = '#0d9488';
                      if (entry.name === 'Ibu Hamil') color = '#db2777';
                      if (entry.name === 'Ibu Nifas') color = '#a855f7';
                      return <Cell key={`cell-${index}`} fill={color} />;
                    })
                  }
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length >= 2) {
    const data = payload[0].payload;
    
    // Sesuaikan nama dan warna khusus untuk bar "Hadir"
    let hadirName = 'Partisipasi Balita (D)';
    let hadirColor = '#0d9488'; // Teal
    
    if (label === 'Ibu Hamil') {
      hadirName = 'Partisipasi Ibu Hamil (D)';
      hadirColor = '#db2777'; // Pink
    } else if (label === 'Ibu Nifas') {
      hadirName = 'Partisipasi Ibu Nifas (D)';
      hadirColor = '#a855f7'; // Purple
    }
    
    return (
      <div className="bg-white p-3 border border-slate-200 rounded-lg shadow-lg">
        <p className="font-bold text-slate-800 mb-1">{label}</p>
        
        <p className="text-sm" style={{ color: payload[0].color }}>
          {payload[0].name}: <span className="font-semibold">{payload[0].value}</span> jiwa
        </p>
        
        <p className="text-sm" style={{ color: hadirColor }}>
          {hadirName}: <span className="font-semibold">{payload[1].value}</span> jiwa
        </p>

        <div className="mt-2 pt-2 border-t border-slate-100">
          <p className="text-xs font-semibold text-teal-600">
            Tingkat Partisipasi: {data.Persentase}%
          </p>
        </div>
      </div>
    );
  }
  return null;
};

export default KinerjaSection;
