/**
 * Alasan form pelayanan (Meja 2-5) hanya bisa DIBACA, untuk kondisi yang pasti ditolak BE tetapi
 * tidak tercakup aturan per meja di drawer (role x langkah x terkunci). null = tidak ada alasan.
 *
 * - mangkir: BE menolak semua langkah sampai Kunjungan Rumah dimulai (pastikanBukanMangkir).
 * - posyandu lain (bidan/kader): kunjungan milik posyandu tempat layanan diberikan; posyandu
 *   tempat sasaran terdaftar kini hanya boleh membaca riwayatnya (KunjunganMilikPosyandu).
 */
export function alasanBacaSaja(detail, user) {
  if (!detail || !user) return null;

  if (detail.status_pelayanan === 'mangkir') {
    return 'Sasaran tercatat tidak hadir (mangkir). Mulai Kunjungan Rumah dari daftar Belum Hadir untuk mengisi data pelayanan.';
  }

  const posyanduSesi = detail.jadwal_posyandu?.posyandu_id;
  const posyanduUser = (user.posyandus || []).map((p) => p.id);
  if (['bidan', 'kader'].includes(user.role) && posyanduSesi && !posyanduUser.includes(posyanduSesi)) {
    const nama = detail.jadwal_posyandu?.posyandu?.nama_posyandu;
    return `Kunjungan ini milik ${nama || 'posyandu lain'} (tempat layanan diberikan), sehingga di sini hanya dapat dibaca.`;
  }

  return null;
}
