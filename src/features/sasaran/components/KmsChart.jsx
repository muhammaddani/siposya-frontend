import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Info } from 'lucide-react';
import { calculateAgeInMonths, formatTanggalPendek, parseDate } from '@/lib/utils';

const HARI_PER_BULAN = 30.4375;

/**
 * Grafik pertumbuhan BB & TB menurut UMUR. Bukan KMS: tidak memuat kurva standar WHO/Kemenkes
 * dan tidak menilai status gizi (z-score sengaja tidak dipakai di sistem ini).
 * @param {Array} data - Array data riwayat kunjungan balita
 * @param {string} tglLahir - Tanggal lahir balita (YYYY-MM-DD)
 * @param {number|string} beratLahir - Berat lahir (kg), titik umur 0 grafik BB
 * @param {number|string} panjangLahir - Panjang lahir (cm), titik umur 0 grafik TB
 */
const KmsChart = ({ data, tglLahir, beratLahir, panjangLahir }) => {
  // Sumbu X = umur (bulan, desimal) agar jarak antartitik sebanding dengan waktu; dua kunjungan
  // di bulan yang sama tidak lagi bertumpuk pada label yang sama.
  const lahir = parseDate(tglLahir);
  // Umur 0 = data kelahiran dari identitas balita, bukan hasil kunjungan.
  const titikLahir = lahir && (parseFloat(beratLahir) || parseFloat(panjangLahir))
    ? [{
        umur: 0,
        label: `Lahir · ${formatTanggalPendek(tglLahir)} ${lahir.getFullYear()}`,
        berat: parseFloat(beratLahir) || null,
        tinggi: parseFloat(panjangLahir) || null,
      }]
    : [];
  const chartData = titikLahir.concat([...(data || [])]
    .filter(k => k.tgl_kunjungan && (k.berat || k.tinggi))
    .sort((a, b) => parseDate(a.tgl_kunjungan) - parseDate(b.tgl_kunjungan))
    .map(kunjungan => {
      const tgl = parseDate(kunjungan.tgl_kunjungan);
      return {
        umur: lahir ? Math.round(((tgl - lahir) / (1000 * 60 * 60 * 24) / HARI_PER_BULAN) * 100) / 100 : null,
        label: `Umur ${calculateAgeInMonths(tglLahir, kunjungan.tgl_kunjungan)} bln · ${formatTanggalPendek(kunjungan.tgl_kunjungan)} ${tgl.getFullYear()}`,
        berat: parseFloat(kunjungan.berat) || null,
        tinggi: parseFloat(kunjungan.tinggi) || null,
      };
    })
    .filter(d => d.umur !== null && d.umur >= 0));

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500 bg-slate-50 rounded-lg border border-slate-200 border-dashed">
        Belum ada hasil pengukuran untuk ditampilkan.
      </div>
    );
  }

  const sumbuUmur = {
    dataKey: 'umur',
    type: 'number',
    // Batas sumbu dibulatkan ke bulan penuh agar tiap label tick = bulan penuh (sama dengan
    // "Usia N bln" di riwayat), sementara titik tetap di umur desimalnya.
    domain: [(min) => Math.floor(min), (max) => Math.ceil(max)],
    allowDecimals: false,
    tick: { fontSize: 12 },
    tickMargin: 10,
    label: { value: 'Umur (bulan)', position: 'insideBottom', offset: -5, fontSize: 11 },
  };
  const labelTooltip = (_, payload) => payload?.[0]?.payload?.label ?? '';
  const sumbuNilai = (jarak) => ({
    domain: [(min) => Math.floor(min - jarak), (max) => Math.ceil(max + jarak)],
    allowDecimals: false,
    tick: { fontSize: 12 },
  });

  return (
    <div className="space-y-6">
      <div className="flex gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
        <Info className="w-4 h-4 shrink-0 text-slate-400 mt-0.5" />
        <span>
          Grafik ini menampilkan hasil pengukuran menurut umur; titik umur 0 adalah berat dan panjang lahir. Grafik ini <b>bukan KMS</b>: tidak memuat
          kurva standar WHO/Kemenkes dan tidak menilai status gizi. Gunakan KMS di Buku KIA untuk penilaian.
        </span>
      </div>

      {/* Grafik Berat Badan */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="text-sm font-bold text-slate-800 mb-4 text-center">Grafik Pertumbuhan Berat Badan (kg)</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 5, right: 30, left: 0, bottom: 15 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis {...sumbuUmur} />
              <YAxis {...sumbuNilai(1)} />
              <Tooltip 
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                labelStyle={{ fontWeight: 'bold', color: '#0f172a' }}
                labelFormatter={labelTooltip}
              />
              <Line 
                type="monotone" 
                dataKey="berat" 
                name="Berat Badan (kg)" 
                stroke="#0d9488" 
                strokeWidth={3}
                dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                activeDot={{ r: 6, fill: '#0d9488', stroke: '#fff' }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Grafik Tinggi Badan */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="text-sm font-bold text-slate-800 mb-4 text-center">Grafik Pertumbuhan Tinggi Badan (cm)</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 5, right: 30, left: 0, bottom: 15 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis {...sumbuUmur} />
              <YAxis {...sumbuNilai(2)} />
              <Tooltip 
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                labelStyle={{ fontWeight: 'bold', color: '#0f172a' }}
                labelFormatter={labelTooltip}
              />
              <Line 
                type="monotone" 
                dataKey="tinggi" 
                name="Tinggi Badan (cm)" 
                stroke="#3b82f6" 
                strokeWidth={3}
                dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                activeDot={{ r: 6, fill: '#3b82f6', stroke: '#fff' }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default KmsChart;
