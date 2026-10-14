/**
 * Satu sumber daftar role per halaman, dipakai AppRoutes (guard) dan SidebarNav (menu), agar
 * keduanya tidak bisa berbeda. Sebelumnya /kunjungan, /sasaran, dan /laporan tanpa guard sehingga
 * role tanpa menu bisa membukanya lewat URL lalu menerima 403 dari BE.
 * Halaman yang tidak tercantum (/kalender, /profil) terbuka untuk semua user yang login.
 */
export const ROLE_HALAMAN = {
  '/dashboard': ['kepala_puskesmas', 'bidan', 'koordinator_imunisasi', 'koordinator_gizi'],
  '/kunjungan': ['kader', 'nakes', 'bidan', 'petugas_gizi'],
  '/mpasi': ['petugas_gizi', 'koordinator_gizi'],
  '/sasaran': ['kepala_puskesmas', 'bidan', 'kader', 'koordinator_imunisasi', 'koordinator_gizi', 'nakes', 'petugas_gizi'],
  // Sama dengan role:... pada route ekspor BE.
  '/laporan': ['kepala_puskesmas', 'bidan', 'koordinator_imunisasi', 'koordinator_gizi', 'petugas_gizi'],
  '/jadwal': ['koordinator_imunisasi'],
  '/jadwal-mpasi': ['koordinator_gizi'],
  '/persetujuan': ['kepala_puskesmas'],
  '/admin': ['admin'],
};

export function bolehBuka(halaman, role) {
  const roles = ROLE_HALAMAN[halaman];
  return roles ? roles.includes(role) : true;
}
