import { execSync } from 'child_process';
import { randomBytes, randomInt } from 'node:crypto';
import type { APIRequestContext, APIResponse } from '@playwright/test';

/**
 * Konfigurasi e2e. Default-nya mengarah ke lingkungan TERISOLASI (database posyandu_ilp_e2e),
 * bukan BE dev, karena spec e2e membuat, mengubah, dan menghapus data.
 * Lihat tests/README.md untuk menyiapkan server BE e2e.
 */
export const API_HOST = process.env.E2E_API_HOST ?? 'http://127.0.0.1:8001';
export const API_URL = `${API_HOST}/api/v1`;

const ARTISAN_ENV = process.env.E2E_ARTISAN_ENV ?? 'e2e';
export const BE_DIR = process.env.E2E_BE_DIR ?? 'E:\\laragon\\www\\api-posyandu-ilp';
const PHP_BIN = process.env.E2E_PHP_BIN ?? 'E:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe';

function waktuWib(): Date {
  return new Date(Date.now() + 7 * 60 * 60 * 1000);
}

function formatTanggal(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Tanggal relatif terhadap hari ini (YYYY-MM-DD, WIB). Pakai ini, bukan tanggal tetap:
 * aturan BE bergantung pada umur/selisih hari (nifas 42 hari, HPHT <= 11 bulan, balita < 60 bulan),
 * sehingga tanggal tetap akan "basi" seiring waktu.
 */
export function tanggalRelatif(hari: number): string {
  const d = waktuWib();
  d.setUTCDate(d.getUTCDate() + hari);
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
  const now = waktuWib();
  const awalTriwulanIni = Math.floor(now.getUTCMonth() / 3) * 3;
  return formatTanggal(new Date(Date.UTC(now.getUTCFullYear(), awalTriwulanIni + 3 * triwulanKe, hari)));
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
export function artisan(args: string, env: Record<string, string> = {}): string {
  return execSync(`"${PHP_BIN}" artisan ${args} --env=${ARTISAN_ENV}`, { cwd: BE_DIR, env: { ...process.env, ...env } }).toString();
}

/** Validasikan persiapan data sebelum skenario menguji perilaku yang dituju. */
export async function fixtureData(response: Promise<APIResponse>) {
  const res = await response;
  if (!res.ok()) {
    throw new Error(`Fixture gagal (${res.status()} ${res.url()}): ${await res.text()}`);
  }
  if (res.status() !== 204) return (await res.json()).data;
}

export function kodeFixture(): string {
  return randomBytes(6).toString('hex');
}

export function nikFixture(): string {
  return `1309${randomInt(10 ** 12).toString().padStart(12, '0')}`;
}


// Tes di luar autentikasi menggunakan kembali sesi akun fixture selama satu worker berjalan.
const tokenFixture = new Map<string, string>();

export async function loginFixture(request: APIRequestContext, username: string): Promise<string> {
  const tersedia = tokenFixture.get(username);
  if (tersedia) return tersedia;
  const { access_token } = await fixtureData(request.post(`${API_URL}/auth/login`, {
    data: { username, password: 'password123' },
  }));
  tokenFixture.set(username, access_token);
  return access_token;
}
