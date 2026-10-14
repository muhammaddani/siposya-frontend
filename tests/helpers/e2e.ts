import { execSync } from 'child_process';

/**
 * Konfigurasi e2e. Default-nya mengarah ke lingkungan TERISOLASI (database posyandu_ilp_e2e),
 * bukan BE dev, karena spec e2e membuat, mengubah, dan menghapus data.
 * Lihat tests/README.md untuk menyiapkan server BE e2e.
 */
export const API_HOST = process.env.E2E_API_HOST ?? 'http://127.0.0.1:8001';
export const API_URL = `${API_HOST}/api/v1`;

const ARTISAN_ENV = process.env.E2E_ARTISAN_ENV ?? 'e2e';
const BE_DIR = process.env.E2E_BE_DIR ?? 'E:\\laragon\\www\\api-posyandu-ilp';
const PHP_BIN = process.env.E2E_PHP_BIN ?? 'E:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe';

function formatTanggal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Tanggal relatif terhadap hari ini (YYYY-MM-DD, tanggal lokal). Pakai ini, bukan tanggal tetap:
 * aturan BE bergantung pada umur/selisih hari (nifas 42 hari, HPHT <= 11 bulan, balita < 60 bulan),
 * sehingga tanggal tetap akan "basi" seiring waktu.
 */
export function tanggalRelatif(hari: number): string {
  const d = new Date();
  d.setDate(d.getDate() + hari);
  return formatTanggal(d);
}

/**
 * Tanggal di bulan PERTAMA triwulan kalender ke-`triwulanKe` sesudah triwulan berjalan, selalu
 * di masa depan dan paling jauh tahun depan (batas jadwal). Monitoring MPASI boleh di bulan mana
 * pun, tetapi satu posyandu hanya punya satu jadwal MPASI per triwulan (dan satu jadwal posyandu
 * per bulan), jadi posyandu yang butuh beberapa jadwal memakai triwulanKe berbeda. Bulan pertama
 * dipakai (bukan Mar/Jun/Sep/Des) agar e2e ikut membuktikan kunci bulan sudah dilepas.
 */
export function tanggalTriwulanBerikutnya(hari = 10, triwulanKe = 1): string {
  const now = new Date();
  const awalTriwulanIni = Math.floor(now.getMonth() / 3) * 3; // 0-based
  return formatTanggal(new Date(now.getFullYear(), awalTriwulanIni + 3 * triwulanKe, hari)); // Date menormalkan bulan > 11
}

/**
 * Pindahkan tanggal jadwal posyandu ke hari ini. Dipakai untuk menguji alur "sesi hari ini"
 * yang butuh jadwal MPASI: jadwal dibuat & disetujui secara sah di tanggal mendatang (API
 * menolak sesi lampau, dan satu posyandu hanya satu jadwal per bulan), lalu digeser.
 */
export function geserTanggalSesiKeHariIni(jadwalPosyanduId: number): void {
  geserTanggalSesi(jadwalPosyanduId, tanggalRelatif(0));
}

/**
 * Pindahkan tanggal jadwal posyandu ke tanggal mana pun, termasuk lampau (yang ditolak API).
 * Hanya untuk menyiapkan kondisi uji, mis. "jadwal induk sudah lewat".
 */
export function geserTanggalSesi(jadwalPosyanduId: number, tanggal: string): void {
  artisan(`tinker --execute="\\App\\Models\\JadwalPosyandu::withoutGlobalScopes()->find(${jadwalPosyanduId})->update(['tanggal_sesi' => '${tanggal}']);"`);
}

/**
 * Cari evaluasi MPASI historis (sebelum hari ini) dari data seeder yang punya petugas gizi.
 * Seeder bersifat acak, jadi ID evaluasi dan petugasnya tidak boleh di-hardcode di spec.
 */
export function cariEvaluasiHistoris(): { id: number; tanggal: string; petugas: string } {
  const php = "$e = \\App\\Models\\EvaluasiMpasiBalita::whereNotNull('jadwal_mpasi_id')"
    + "->whereDate('tanggal_monitoring', '<', now()->toDateString())"
    + "->whereHas('jadwalMpasi.petugas')->orderBy('id')->first();"
    + " echo 'JSON:' . json_encode(['id' => $e->id, 'tanggal' => $e->tanggal_monitoring->toDateString(),"
    + " 'petugas' => $e->jadwalMpasi->petugas->first()->username]);";
  const out = artisan(`tinker --execute="${php}"`);
  const json = out.match(/JSON:(\{.*\})/);
  if (!json) throw new Error(`Evaluasi MPASI historis tidak ditemukan di DB e2e: ${out}`);
  return JSON.parse(json[1]);
}

/** Jalankan perintah artisan pada lingkungan e2e (selalu dengan --env, tidak pernah ke DB dev). */
export function artisan(args: string): string {
  return execSync(`"${PHP_BIN}" artisan ${args} --env=${ARTISAN_ENV}`, { cwd: BE_DIR }).toString();
}
