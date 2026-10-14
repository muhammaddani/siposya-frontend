/**
 * Halaman awal tiap role. Dipakai saat login, untuk rute tak dikenal, DAN saat rute ditolak
 * (ProtectedRoute): fallback lama mengirim admin/petugas gizi ke /dashboard yang juga menolak
 * mereka, sehingga konten kosong.
 */
export function defaultPathForRole(role) {
  if (role === 'kader' || role === 'nakes') return '/kunjungan';
  if (role === 'petugas_gizi') return '/mpasi';
  if (role === 'admin') return '/admin/users';
  return '/dashboard';
}
