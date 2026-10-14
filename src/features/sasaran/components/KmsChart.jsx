import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

/**
 * Komponen Grafik KMS untuk memvisualisasikan data berat badan dan tinggi badan balita
 * @param {Array} data - Array data riwayat kunjungan balita
 */
const KmsChart = ({ data }) => {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-500 bg-slate-50 rounded-lg border border-slate-200 border-dashed">
        Belum ada data kunjungan untuk menampilkan grafik.
      </div>
    );
  }

  // Siapkan data untuk grafik, diurutkan berdasarkan tanggal dari yang paling lama ke terbaru
  const chartData = [...data]
    .sort((a, b) => new Date(a.tgl_kunjungan) - new Date(b.tgl_kunjungan))
    .map(kunjungan => ({
      tanggal: new Date(kunjungan.tgl_kunjungan).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
      berat: parseFloat(kunjungan.berat) || null,
      tinggi: parseFloat(kunjungan.tinggi) || null,
      umur_bulan: Math.floor((new Date(kunjungan.tgl_kunjungan) - new Date(kunjungan.balita?.tanggal_lahir || kunjungan.tgl_kunjungan)) / (1000 * 60 * 60 * 24 * 30.44))
    }));

  return (
    <div className="space-y-6">
      {/* Grafik Berat Badan */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="text-sm font-bold text-slate-800 mb-4 text-center">Grafik Pertumbuhan Berat Badan (kg)</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 5, right: 30, left: 0, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="tanggal" tick={{ fontSize: 12 }} tickMargin={10} />
              <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 12 }} />
              <Tooltip 
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                labelStyle={{ fontWeight: 'bold', color: '#0f172a' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', marginTop: '10px' }} />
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
              margin={{ top: 5, right: 30, left: 0, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="tanggal" tick={{ fontSize: 12 }} tickMargin={10} />
              <YAxis domain={['dataMin - 2', 'dataMax + 2']} tick={{ fontSize: 12 }} />
              <Tooltip 
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                labelStyle={{ fontWeight: 'bold', color: '#0f172a' }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', marginTop: '10px' }} />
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
