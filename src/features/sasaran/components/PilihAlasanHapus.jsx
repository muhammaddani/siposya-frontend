/**
 * Alasan penghapusan sasaran (wajib dipilih). Menentukan pelaporan: data dobel tidak dihitung D/S
 * dan tidak diekspor; pindah/meninggal/lainnya tetap dihitung untuk bulan-bulan saat masih aktif.
 */
const ALASAN_HAPUS = [
  { value: 'pindah', label: 'Pindah domisili / posyandu' },
  { value: 'meninggal', label: 'Meninggal dunia' },
  { value: 'dobel', label: 'Data dobel (terdaftar dua kali)' },
  { value: 'lainnya', label: 'Lainnya' },
];

const PilihAlasanHapus = ({ value, onChange, disabled = false }) => (
  <div className="space-y-1.5 pt-2">
    <label htmlFor="alasan_hapus" className="text-sm font-medium text-slate-700">Alasan penghapusan</label>
    <select
      id="alasan_hapus"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
    >
      <option value="" disabled>Pilih alasan...</option>
      {ALASAN_HAPUS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
    </select>
    <p className="text-xs text-slate-500">
      {value === 'dobel'
        ? 'Data dobel tidak dihitung dalam laporan dan ekspor. Pastikan data yang benar tetap aktif.'
        : 'Kunjungan yang sudah terjadi tetap dihitung dalam laporan bulan-bulan saat sasaran masih aktif.'}
    </p>
  </div>
);

export default PilihAlasanHapus;
