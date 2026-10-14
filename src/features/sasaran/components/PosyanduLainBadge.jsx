import { Lock } from 'lucide-react';

/**
 * Penanda kunjungan yang terjadi di posyandu lain (sebelum sasaran pindah).
 * Kunjungan itu milik posyandu tempat layanan; posyandu saat ini hanya bisa membacanya.
 */
const PosyanduLainBadge = ({ kunjungan, posyanduSaatIniId }) => {
  const posyandu = kunjungan?.jadwal_posyandu?.posyandu;
  if (!posyandu || posyandu.id === posyanduSaatIniId) return null;

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
      title="Kunjungan ini milik posyandu tempat layanan diberikan dan hanya dapat dibaca."
    >
      <Lock className="h-3 w-3" />
      {posyandu.nama_posyandu} · baca saja
    </span>
  );
};

export default PosyanduLainBadge;
