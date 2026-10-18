import { test, expect, devices, type Browser, type Page, type Locator } from '@playwright/test';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { format, parseISO } from 'date-fns';
import { id as localeID } from 'date-fns/locale';

/**
 * Gladi UAT: menjalankan ke-35 test case `SIPOSYA-TA/uat/rencana-uat.md` di tampilan HP (Pixel 7)
 * terhadap lingkungan e2e TERISOLASI dengan DB seeder segar, memakai data dari `uat:siapkan`.
 * Tujuannya memastikan setiap test case bisa dijalankan dan hasilnya sesuai harapan SEBELUM
 * responden datang (verifikasi lingkungan uji). Bukan pengganti UAT oleh responden.
 *
 * Setiap test case dicatat Sesuai / Tidak Sesuai beserta pengamatan dan screenshot; gladi
 * berlanjut walaupun satu test case gagal. Hasil: OUT/hasil-gladi.json dan OUT/<id>.png.
 */
const OUT = process.env.UAT_OUT ?? 'E:\\laragon\\www\\SIPOSYA-TA\\uat\\gladi';
const BE_DIR = 'E:\\laragon\\www\\api-posyandu-ilp';
const PHP_BIN = 'E:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe';
const TEMPLATE_MPASI = 'E:\\laragon\\www\\SIPOSYA-TA\\contoh_format_mpasi.xls';
const FE = 'http://localhost:5174';
// Kata sandi akun uji dibaca dari seeder (DB e2e), tidak ditulis ke berkas hasil.
const PASS = fs.readFileSync(path.join(BE_DIR, 'database', 'seeders', 'SystemUserSeeder.php'), 'utf8').match(/\$password = '([^']+)'/)![1];
const PASS_AKUN_BARU = 'UjiUat2026x';

type Hasil = { id: string; judul: string; peran: string; status: 'Sesuai' | 'Tidak Sesuai'; pengamatan: string; gambar: string };
const hasil: Hasil[] = [];
let D: any; // keluaran uat:siapkan

function artisan(args: string, env: Record<string, string> = {}): string {
  return execSync(`"${PHP_BIN}" artisan ${args}`, { cwd: BE_DIR, env: { ...process.env, ...env } }).toString();
}
function json(out: string): any {
  const m = out.match(/JSON:(\{.*\})/);
  if (!m) throw new Error(`Keluaran tanpa JSON: ${out.slice(0, 400)}`);
  return JSON.parse(m[1]);
}
const tgl = (d: string) => format(parseISO(d), 'dd-MM-yyyy');
const pil = (d: string) => format(parseISO(d), 'dd MMM yyyy', { locale: localeID }); // format kartu Persetujuan

async function masuk(browser: Browser, username: string, sandi = PASS): Promise<Page> {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], baseURL: FE, locale: 'id-ID', timezoneId: 'Asia/Jakarta', acceptDownloads: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  await page.goto('/login');
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(sandi);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });
  return page;
}
const toast = (p: Page, teks: string | RegExp) => p.locator('[data-sonner-toast]', { hasText: teks }).first().waitFor({ timeout: 20000 });
async function tungguToastHilang(p: Page) {
  await p.waitForTimeout(400);
  await p.locator('[data-sonner-toast]').first().waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
}
async function tenang(p: Page, ms = 600) {
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.waitForTimeout(ms);
}
const terlihat = (l: Locator) => l.filter({ visible: true });
async function pilihMulti(p: Page, placeholder: RegExp, opsi?: string) {
  await terlihat(p.getByRole('button', { name: placeholder })).first().click();
  const o = opsi ? terlihat(p.getByRole('option', { name: opsi, exact: true })).first()
    : terlihat(p.getByRole('option')).filter({ hasNotText: /^(Pilih Semua|Reset|Tutup)$/ }).first();
  await o.click();
  await terlihat(p.getByRole('option', { name: 'Tutup', exact: true })).first().click();
}
async function bukaTab(p: Page, nama: RegExp) {
  if (!/\/kunjungan/.test(p.url())) await p.goto('/kunjungan');
  await tenang(p, 400);
  await p.getByRole('tab', { name: nama }).first().click();
  await tenang(p, 500);
}
async function bukaKartu(p: Page, nama: string) {
  // Klik pada nama: titik tengah kartu di HP jatuh tepat di tombol salin NIK.
  await terlihat(p.locator('div.cursor-pointer', { hasText: nama })).first().getByText(nama, { exact: true }).click();
  const d = p.getByRole('dialog');
  await d.waitFor();
  await tenang(p, 500);
  return d;
}
async function cariSasaran(p: Page, tab: 'balita' | 'bumil', kunci: string) {
  await p.goto(`/sasaran?tab=${tab}`);
  await tenang(p);
  await terlihat(p.getByPlaceholder(/Cari/)).first().fill(kunci);
  await tenang(p, 900);
}
async function kebab(p: Page, menu: string) {
  await terlihat(p.locator('button:has(svg.lucide-ellipsis-vertical)')).first().click();
  await p.getByRole('menuitem', { name: menu }).click();
}
async function unduh(p: Page, posyandu: string | null, judulFormat: string, simpanSebagai: string) {
  await p.goto('/laporan');
  await tenang(p);
  const combo = p.getByRole('combobox').filter({ hasText: /Pilih Posyandu|Posyandu/ }).first();
  if (posyandu && await combo.isEnabled()) {
    await combo.click();
    await p.getByRole('option', { name: posyandu }).click();
  }
  const kartu = p.locator('div', { hasText: judulFormat }).filter({ has: p.getByRole('button', { name: /Unduh Excel/ }) }).last();
  const [d] = await Promise.all([p.waitForEvent('download'), kartu.getByRole('button', { name: /Unduh Excel/ }).click()]);
  const file = path.join(OUT, `${simpanSebagai}-${d.suggestedFilename()}`);
  await d.saveAs(file);
  await toast(p, 'berhasil diunduh');
  return file;
}

test.describe('Gladi UAT di HP (35 test case)', () => {
  test('alur lengkap R01-R08', async ({ browser }) => {
    test.setTimeout(1_200_000);
    fs.mkdirSync(OUT, { recursive: true });
    D = json(artisan('uat:siapkan --env=e2e --json'));
    const J = D.jadwal;
    const A = D.akun;
    const halaman: Record<string, Page> = {};
    const peran = async (kode: string) => (halaman[kode] ??= await masuk(browser, A[kode]));

    async function tc(id: string, judul: string, kodePeran: string, fn: (p: Page) => Promise<string>) {
      const p = await peran(kodePeran);
      let status: Hasil['status'] = 'Sesuai';
      let pengamatan = '';
      await test.step(`${id} ${judul}`, async () => {
        try {
          pengamatan = await fn(p);
        } catch (e: any) {
          status = 'Tidak Sesuai';
          pengamatan = `GAGAL: ${String(e?.message ?? e).split('\n')[0].slice(0, 300)}`;
        }
      });
      await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(OUT, `${id}.png`) }).catch(() => {});
      hasil.push({ id, judul, peran: `${kodePeran} (${A[kodePeran]})`, status, pengamatan, gambar: `${id}.png` });
      await p.keyboard.press('Escape').catch(() => {});
      await tungguToastHilang(p);
    }

    // ------------------------------------------------------------ R01 Admin
    const akunBaru = `kader_uat_${format(new Date(), 'ddMM')}`;
    await tc('UAT-ADM-01', 'Menambah akun kader baru dan menugaskannya ke posyandu', 'admin', async (p) => {
      await p.goto('/admin/users'); await tenang(p);
      await p.getByRole('button', { name: 'Pengguna Baru' }).click();
      const d = p.getByRole('dialog', { name: 'Tambah Pengguna Baru' });
      await d.locator('[name="nama_lengkap"]').fill('Kader Uji UAT');
      await d.locator('[name="username"]').fill(akunBaru);
      await d.locator('[name="password"]').fill(PASS_AKUN_BARU);
      await d.locator('[name="jenis_kelamin"]').selectOption('P');
      await d.locator('[name="role"]').selectOption('kader');
      await d.getByLabel(D.posyandu, { exact: true }).check();
      await d.getByRole('button', { name: 'Simpan Pengguna' }).click();
      await toast(p, 'Pengguna berhasil ditambahkan');
      const baru = await masuk(browser, akunBaru, PASS_AKUN_BARU);
      const menuKader = await baru.getByText('Pelayanan Kunjungan').first().isVisible().catch(() => false);
      const url = new URL(baru.url()).pathname;
      await baru.context().close();
      return `Pesan "Pengguna berhasil ditambahkan" tampil. Akun ${akunBaru} berhasil login (halaman ${url})${menuKader ? ', menu Pelayanan Kunjungan tersedia' : ''}.`;
    });
    await tc('UAT-ADM-02', 'Menambah posyandu baru pada sebuah nagari', 'admin', async (p) => {
      const nama = `Posyandu Uji UAT ${format(new Date(), 'ddMM')}`;
      await p.goto('/admin/posyandu'); await tenang(p);
      await p.getByRole('button', { name: 'Posyandu Baru' }).click();
      const d = p.getByRole('dialog', { name: 'Tambah Posyandu' });
      await d.locator('#nama_posyandu').fill(nama);
      if (D.nagari) await d.locator('#nagari_id').selectOption({ label: D.nagari });
      await d.locator('#alamat_lengkap').fill('Jorong Uji UAT');
      await d.getByRole('button', { name: 'Simpan' }).click();
      await toast(p, 'Posyandu berhasil ditambahkan');
      await terlihat(p.getByPlaceholder(/Cari nama posyandu/)).first().fill('Uji UAT');
      await tenang(p, 900);
      await expect(terlihat(p.getByText(nama)).first()).toBeVisible();
      return `Pesan "Posyandu berhasil ditambahkan" tampil; "${nama}" muncul di daftar (Nagari ${D.nagari}).`;
    });
    await tc('UAT-ADM-03', 'Melihat jejak perubahan data di audit log', 'admin', async (p) => {
      await p.goto('/admin/audit'); await tenang(p);
      await p.getByPlaceholder(/Cari NIK, Nama/).fill('Uji UAT');
      await tenang(p, 1200);
      await p.getByText(/Memuat data log aktivitas/).waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
      await expect.poll(() => p.locator('tbody tr').filter({ hasText: /Uji UAT/ }).count(), { timeout: 30000 }).toBeGreaterThan(0);
      const baris = await p.locator('tbody tr').filter({ hasText: /Uji UAT/ }).count();
      return `Pencarian "Uji UAT" menampilkan ${baris} baris riwayat (akun dan posyandu dari ADM-01/02) beserta pelaku dan waktunya.`;
    });

    // ------------------------------------------------------------ R03 Koordinator Imunisasi
    async function formJadwal(p: Page, tanggal: string, posyandu: string, petugas?: string) {
      await p.goto('/jadwal'); await tenang(p);
      await terlihat(p.locator('button:has(svg.lucide-plus)')).first().click();
      const d = p.getByRole('dialog', { name: 'Buat Jadwal Posyandu Baru' });
      await d.locator('#tanggal_sesi').fill(tanggal);
      await pilihMulti(p, /Pilih Posyandu/, posyandu);
      return d;
    }
    await tc('UAT-KIM-01', 'Membuat jadwal posyandu', 'koordinator_imunisasi', async (p) => {
      const d = await formJadwal(p, J.kim01.tanggal, J.kim01.posyandu);
      await pilihMulti(p, /Pilih Petugas/, J.kim01.petugas);
      await d.getByRole('button', { name: 'Simpan Jadwal' }).click();
      await toast(p, 'berhasil ditambahkan');
      return `Jadwal ${J.kim01.posyandu} ${tgl(J.kim01.tanggal)} dengan petugas ${J.kim01.petugas} tersimpan; status menunggu persetujuan.`;
    });
    await tc('UAT-KIM-02', 'Membuat jadwal kedua untuk diuji penolakan', 'koordinator_imunisasi', async (p) => {
      const d = await formJadwal(p, J.kim02.tanggal, J.kim02.posyandu);
      await pilihMulti(p, /Pilih Petugas/);
      await d.getByRole('button', { name: 'Simpan Jadwal' }).click();
      await toast(p, 'berhasil ditambahkan');
      return `Jadwal ${J.kim02.posyandu} ${tgl(J.kim02.tanggal)} tersimpan; status menunggu persetujuan.`;
    });
    await tc('UAT-KIM-03', 'Mencegah petugas bertugas di dua jadwal pada hari yang sama', 'koordinator_imunisasi', async (p) => {
      const d = await formJadwal(p, J.kim03.tanggal, J.kim03.posyandu);
      await terlihat(p.getByRole('button', { name: /Pilih Petugas/ })).first().click();
      await p.waitForTimeout(500);
      const ada = await p.getByRole('option', { name: J.kim03.petugas, exact: true }).count();
      const lain = await p.getByRole('option').filter({ hasNotText: /^(Pilih Semua|Reset|Tutup)$/ }).count();
      await p.getByRole('option', { name: 'Tutup', exact: true }).click();
      await d.getByRole('button', { name: 'Batal' }).click();
      expect(ada).toBe(0);
      return `Pada tanggal ${tgl(J.kim03.tanggal)} petugas ${J.kim03.petugas} tidak muncul di pilihan petugas (sudah bertugas di ${J.kim01.posyandu}); ${lain} petugas lain tetap tersedia.`;
    });
    await tc('UAT-KIM-04', 'Mengubah jadwal yang masih menunggu', 'koordinator_imunisasi', async (p) => {
      await p.goto('/jadwal'); await tenang(p);
      const sekarang = new Date();
      const target = parseISO(J.kim01.tanggal);
      const langkah = (target.getFullYear() - sekarang.getFullYear()) * 12 + target.getMonth() - sekarang.getMonth();
      for (let i = 0; i < langkah; i++) {
        await terlihat(p.locator('button:has(svg.lucide-chevron-right)')).first().click();
        await tenang(p, 300);
      }
      await terlihat(p.locator(`span[title="${J.kim01.posyandu}"]`)).first().click();
      const hari = p.getByRole('dialog').filter({ hasText: J.kim01.posyandu }).first();
      await hari.getByRole('button', { name: 'Edit' }).first().click();
      const e = p.getByRole('dialog', { name: 'Edit Jadwal Posyandu' });
      await e.locator('#tanggal_sesi').fill(J.kim04.tanggal_baru);
      await e.getByRole('button', { name: 'Simpan Perubahan' }).click();
      await toast(p, 'berhasil diperbarui');
      return `Tanggal jadwal ${J.kim01.posyandu} diubah dari ${tgl(J.kim01.tanggal)} menjadi ${tgl(J.kim04.tanggal_baru)}; pesan "Jadwal Posyandu berhasil diperbarui" tampil.`;
    });

    // ------------------------------------------------------------ R04 Koordinator Gizi (pembuatan)
    async function formMpasi(p: Page) {
      await p.goto('/jadwal-mpasi'); await tenang(p);
      await terlihat(p.locator('button:has(svg.lucide-plus)')).first().click();
      return p.getByRole('dialog', { name: 'Buat Jadwal MPASI Baru' });
    }
    await tc('UAT-KGZ-01', 'Membuat jadwal monitoring MPASI', 'koordinator_gizi', async (p) => {
      const d = await formMpasi(p);
      const opsi = d.locator('#jadwal_posyandu_id option', { hasText: J.kgz01.posyandu });
      const nilai = await opsi.first().getAttribute('value');
      const label = (await opsi.first().textContent())?.trim();
      await d.locator('#jadwal_posyandu_id').selectOption(nilai!);
      await pilihMulti(p, /Pilih Petugas Gizi/);
      await d.getByRole('button', { name: 'Simpan Jadwal' }).click();
      await toast(p, 'berhasil diajukan');
      return `Jadwal MPASI pada sesi "${label}" diajukan; pesan "Jadwal Monitoring MPASI berhasil diajukan" tampil (menunggu persetujuan).`;
    });
    await tc('UAT-KGZ-02', 'Mencegah dua jadwal MPASI dalam satu triwulan', 'koordinator_gizi', async (p) => {
      const d = await formMpasi(p);
      const semua = await d.locator('#jadwal_posyandu_id option').count();
      const ada = await d.locator('#jadwal_posyandu_id option', { hasText: J.kgz02.posyandu }).count();
      await d.getByRole('button', { name: 'Batal' }).click();
      expect(ada).toBe(0);
      return `Sesi ${J.kgz02.posyandu} (${tgl(J.kgz02.tanggal)}) tidak ada di pilihan "Sesi Posyandu" karena triwulan ini sudah punya jadwal MPASI; ${semua - 1} sesi lain tersedia.`;
    });
    await tc('UAT-KGZ-03', 'Melihat matriks MPASI per triwulan', 'koordinator_gizi', async (p) => {
      await p.goto('/mpasi'); await tenang(p, 1200);
      await expect(terlihat(p.getByText(/Triwulan ini \(TW\d \d{4}\)/)).first()).toBeVisible();
      const kartu = await terlihat(p.getByText(/Triwulan ini \(TW\d \d{4}\)/)).count();
      return `Halaman Monitoring MPASI menampilkan ${kartu} kartu balita, masing-masing dengan status "Triwulan ini" dan riwayat pemeriksaan ke-I, II, dst.`;
    });

    // ------------------------------------------------------------ R02 Kepala Puskesmas (persetujuan)
    const kartuPersetujuan = (p: Page, posyandu: string, tanggal: string, tipe: 'Posyandu' | 'MPASI') =>
      terlihat(p.locator(String.raw`div.md\:hidden.space-y-4 > div`).filter({ hasText: posyandu }).filter({ hasText: pil(tanggal) })
        .filter({ hasText: tipe })).first();
    await tc('UAT-KPS-01', 'Menyetujui jadwal posyandu', 'kepala_puskesmas', async (p) => {
      await p.goto('/persetujuan'); await tenang(p, 1000);
      await kartuPersetujuan(p, J.kim01.posyandu, J.kim04.tanggal_baru, 'Posyandu').getByRole('button', { name: 'Setujui', exact: true }).click();
      await toast(p, 'Jadwal Posyandu berhasil disetujui');
      return `Jadwal ${J.kim01.posyandu} ${tgl(J.kim04.tanggal_baru)} (hasil KIM-01/04) disetujui; pesan "Jadwal Posyandu berhasil disetujui" tampil.`;
    });
    await tc('UAT-KPS-02', 'Menolak jadwal dengan alasan', 'kepala_puskesmas', async (p) => {
      await p.goto('/persetujuan'); await tenang(p, 1000);
      await kartuPersetujuan(p, J.kim02.posyandu, J.kim02.tanggal, 'Posyandu').getByRole('button', { name: 'Tolak', exact: true }).click();
      const d = p.getByRole('dialog', { name: 'Tolak Jadwal' });
      await expect(d.getByRole('button', { name: 'Konfirmasi Tolak' })).toBeDisabled();
      await d.locator('#alasan_penolakan').fill('Bentrok dengan kegiatan nagari (uji UAT)');
      await d.getByRole('button', { name: 'Konfirmasi Tolak' }).click();
      await toast(p, 'Jadwal Posyandu berhasil ditolak');
      await p.getByRole('button', { name: /Riwayat Ditolak/ }).click();
      await tenang(p, 600);
      await expect(terlihat(p.getByText('Bentrok dengan kegiatan nagari (uji UAT)')).first()).toBeVisible();
      return `Tombol konfirmasi nonaktif sebelum alasan diisi. Jadwal ${J.kim02.posyandu} ${tgl(J.kim02.tanggal)} ditolak; alasannya tampil di Riwayat Ditolak.`;
    });
    await tc('UAT-KPS-03', 'Menyetujui jadwal monitoring MPASI', 'kepala_puskesmas', async (p) => {
      await p.goto('/persetujuan'); await tenang(p, 1000);
      await kartuPersetujuan(p, J.kgz01.posyandu, J.kgz01.tanggal, 'MPASI').getByRole('button', { name: 'Setujui', exact: true }).click();
      await toast(p, 'Jadwal MPASI berhasil disetujui');
      return `Jadwal MPASI ${J.kgz01.posyandu} ${tgl(J.kgz01.tanggal)} (hasil KGZ-01) disetujui.`;
    });

    // ------------------------------------------------------------ R05 Bidan (awal sesi)
    const BB = D.bumil_baru;
    const BL = D.balita_baru;
    await tc('UAT-BDN-01', 'Membuka sesi posyandu hari ini', 'bidan', async (p) => {
      await p.goto('/kunjungan'); await tenang(p, 1000);
      await terlihat(p.getByRole('button', { name: /Mulai Sesi/ })).first().click();
      await toast(p, /dibuka/);
      await tenang(p, 800);
      await expect(terlihat(p.getByText('Sesi Sedang Berjalan')).first()).toBeVisible();
      return `Pesan "Sesi Posyandu berhasil dibuka!" tampil; status widget "Sesi Sedang Berjalan" untuk ${D.posyandu}.`;
    });
    async function formBumil(p: Page, nik: string, nama: string, lahir: string) {
      await p.goto('/sasaran?tab=bumil'); await tenang(p);
      await terlihat(p.getByRole('button', { name: /Tambah Ibu Hamil/ })).first().click();
      const d = p.getByRole('dialog').first();
      const pos = d.locator('#posyandu_id');
      if (await pos.isEnabled()) await pos.selectOption(String(D.posyandu_id));
      await d.locator('#nik').fill(nik);
      await d.locator('#nama_ibu').fill(nama);
      await d.locator('#tanggal_lahir').fill(lahir);
      await d.locator('#kehamilan_ke').fill(String(BB.kehamilan_ke));
      await d.locator('#hpht_pendaftaran').fill(BB.hpht);
      await d.locator('#kepemilikan_buku_kia').selectOption('1');
      await d.locator('#alamat_lengkap').fill(BB.alamat);
      await p.waitForTimeout(1300); // cek NIK otomatis
      await d.getByRole('button', { name: /Daftarkan/ }).click();
      return d;
    }
    await tc('UAT-BDN-02', 'Mendaftarkan ibu hamil baru', 'bidan', async (p) => {
      await formBumil(p, BB.nik, BB.nama, BB.tanggal_lahir);
      await toast(p, 'berhasil');
      await cariSasaran(p, 'bumil', BB.nik);
      await expect(terlihat(p.getByText(BB.nama)).first()).toBeVisible();
      return `Pesan berhasil tampil; "${BB.nama}" (NIK ${BB.nik}) muncul di daftar sasaran ibu hamil.`;
    });
    await tc('UAT-BDN-03', 'Peringatan data ganda saat mendaftar', 'bidan', async (p) => {
      const nikLain = '1371' + String(Date.now()).slice(-12);
      const d = await formBumil(p, nikLain, D.acuan_ibu_dobel.nama, D.acuan_ibu_dobel.tanggal_lahir);
      const dobel = p.getByRole('dialog').filter({ hasText: 'Kemungkinan Sudah Terdaftar' });
      await dobel.waitFor();
      await p.screenshot({ path: path.join(OUT, 'UAT-BDN-03-dialog.png') });
      await dobel.getByRole('button', { name: 'Buka data lama' }).first().click();
      await expect(p.locator('#nama_ibu')).toHaveValue(D.acuan_ibu_dobel.nama);
      await expect(p.locator('#nik')).not.toHaveValue(nikLain);
      await d.getByRole('button', { name: /Batal|Tutup/ }).first().click().catch(() => {});
      await cariSasaran(p, 'bumil', nikLain);
      await expect(terlihat(p.getByText(nikLain))).toHaveCount(0);
      return `Dialog "Kemungkinan Sudah Terdaftar" tampil dengan data ${D.acuan_ibu_dobel.nama} (lahir ${tgl(D.acuan_ibu_dobel.tanggal_lahir)}); "Buka data lama" membuka form data yang sudah ada, dan NIK baru tidak terdaftar.`;
    });

    // ------------------------------------------------------------ R07 Kader (Langkah 1-3)
    await tc('UAT-KDR-01', 'Mendaftarkan balita baru', 'kader', async (p) => {
      await p.goto('/sasaran?tab=balita'); await tenang(p);
      await terlihat(p.getByRole('button', { name: /Tambah Balita/ })).first().click();
      const d = p.getByRole('dialog').first();
      const pos = d.locator('#posyandu_id');
      if (await pos.isEnabled()) await pos.selectOption(String(D.posyandu_id));
      await d.locator('#nik').fill(BL.nik);
      await d.locator('#nama_anak').fill(BL.nama);
      await d.locator('#jenis_kelamin').selectOption(BL.jenis_kelamin);
      await d.locator('#tgl_lahir').fill(BL.tgl_lahir);
      await d.locator('#anak_ke').fill(String(BL.anak_ke));
      await d.locator('#usia_hamil').fill(String(BL.usia_hamil));
      await d.locator('#berat_lahir').fill(String(BL.berat_lahir));
      await d.locator('#nama_ortu').fill(BL.nama_ortu);
      await d.locator('#nik_ortu').fill(BL.nik_ortu);
      await d.locator('#alamat_lengkap').fill(BL.alamat);
      await p.waitForTimeout(1300);
      await d.getByRole('button', { name: 'Daftarkan Balita' }).click();
      await toast(p, 'berhasil');
      await cariSasaran(p, 'balita', BL.nik);
      await expect(terlihat(p.getByText(BL.nama)).first()).toBeVisible();
      return `Pesan berhasil tampil; "${BL.nama}" (NIK ${BL.nik}, lahir ${tgl(BL.tgl_lahir)}) muncul di daftar sasaran balita.`;
    });
    async function catatHadir(p: Page, nik: string) {
      await bukaTab(p, /Pendaftaran/);
      await terlihat(p.getByRole('listitem').filter({ hasText: nik })).first().getByRole('button', { name: 'Hadir' }).click();
      await p.getByRole('button', { name: 'Ya, Catat Hadir' }).click();
      await toast(p, /berhasil/);
    }
    await tc('UAT-KDR-02', 'Mencatat kehadiran (Langkah 1)', 'kader', async (p) => {
      await catatHadir(p, BL.nik);
      await tungguToastHilang(p);
      await bukaTab(p, /Pengukuran/);
      await expect(terlihat(p.locator('div.cursor-pointer', { hasText: BL.nama })).first()).toBeVisible();
      return `Konfirmasi "Ya, Catat Hadir" berhasil; ${BL.nama} tampil di antrean Pengukuran (Langkah 2).`;
    });
    await tc('UAT-KDR-03', 'Pengukuran dan pencatatan KIA (Langkah 2-3)', 'kader', async (p) => {
      await bukaTab(p, /Pengukuran/);
      let d = await bukaKartu(p, BL.nama);
      await d.locator('input[name="berat"]').fill('8.2');
      await d.locator('input[name="tinggi"]').fill('69.5');
      await d.locator('select[name="cara_ukur"]').selectOption('terlentang');
      await d.locator('input[name="lila"]').fill('14');
      await d.locator('input[name="lingkar_kepala"]').fill('43');
      await d.locator('select[name="pitting_edema"]').selectOption('4');
      await d.getByRole('button', { name: 'Simpan Pengukuran' }).click();
      await toast(p, 'Pengukuran berhasil disimpan');
      await d.waitFor({ state: 'hidden' });
      await tungguToastHilang(p);
      await bukaTab(p, /Pencatatan/);
      d = await bukaKartu(p, BL.nama);
      await d.getByRole('button', { name: 'Konfirmasi Selesai Catat KIA' }).click();
      await d.waitFor({ state: 'hidden' });
      await bukaTab(p, /Pelayanan/);
      await expect(terlihat(p.locator('div.cursor-pointer', { hasText: BL.nama })).first()).toBeVisible();
      return `Berat 8,2 kg, tinggi 69,5 cm (terlentang), LiLA 14 cm, lingkar kepala 43 cm tersimpan; pencatatan KIA dikonfirmasi; ${BL.nama} tampil di antrean Pelayanan (Langkah 4).`;
    });
    await tc('UAT-KDR-05', 'Mencatat kehadiran dan pengukuran ibu hamil (Langkah 1-3)', 'kader', async (p) => {
      await catatHadir(p, BB.nik);
      await tungguToastHilang(p);
      await bukaTab(p, /Pengukuran/);
      let d = await bukaKartu(p, BB.nama);
      await d.locator('input[name="berat"]').fill('55');
      await d.locator('input[name="tinggi"]').fill('155');
      await d.locator('input[name="lila"]').fill('25');
      await d.getByRole('button', { name: 'Simpan Pengukuran' }).click();
      await toast(p, /Pengukuran Bumil berhasil disimpan/);
      await d.waitFor({ state: 'hidden' });
      await tungguToastHilang(p);
      await bukaTab(p, /Pencatatan/);
      d = await bukaKartu(p, BB.nama);
      await d.getByRole('button', { name: 'Konfirmasi Selesai Catat KIA' }).click();
      await d.waitFor({ state: 'hidden' });
      await bukaTab(p, /Pelayanan/);
      await expect(terlihat(p.locator('div.cursor-pointer', { hasText: BB.nama })).first()).toBeVisible();
      return `${BB.nama}: hadir dicatat, berat 55 kg, tinggi 155 cm, LiLA 25 cm tersimpan, KIA dikonfirmasi; tampil di antrean Pelayanan (Langkah 4).`;
    });

    // ------------------------------------------------------------ Langkah 4 (bidan, nakes)
    await tc('UAT-BDN-04', 'Mengisi Langkah 4 (pelayanan) balita', 'bidan', async (p) => {
      await bukaTab(p, /Pelayanan/);
      const d = await bukaKartu(p, BL.nama);
      await d.locator('input[name="checklist_perkembangan_lengkap"]').check();
      await d.getByRole('button', { name: 'Simpan Tindakan' }).click();
      await toast(p, 'Tindakan medis tersimpan');
      await d.waitFor({ state: 'hidden' });
      await bukaTab(p, /Penyuluhan/);
      await expect(terlihat(p.locator('div.cursor-pointer', { hasText: BL.nama })).first()).toBeVisible();
      return `Pelayanan (ceklis perkembangan lengkap) tersimpan; ${BL.nama} pindah ke antrean Penyuluhan (Langkah 5).`;
    });
    await tc('UAT-NKS-02', 'Menolak format tekanan darah yang salah', 'nakes', async (p) => {
      await bukaTab(p, /Pelayanan/);
      const d = await bukaKartu(p, BB.nama);
      await d.locator('input[name="tekanan_darah"]').fill('120-80');
      await d.locator('input[name="ttd_diterima"]').fill('30');
      await d.getByRole('button', { name: 'Simpan Pemeriksaan ANC' }).click();
      await expect(d.getByText('Format sistolik/diastolik, misal 120/80')).toBeVisible();
      await expect(d).toBeVisible();
      return 'Isian "120-80" ditolak: tampil pesan "Format sistolik/diastolik, misal 120/80"; panel tetap terbuka dan data tidak tersimpan.';
    });
    await tc('UAT-NKS-01', 'Mengisi Langkah 4 (pemeriksaan) ibu hamil', 'nakes', async (p) => {
      const d = p.getByRole('dialog');
      if (!(await d.isVisible())) await bukaKartu(p, BB.nama);
      await d.locator('input[name="tekanan_darah"]').fill('120/80');
      await d.locator('input[name="ttd_diterima"]').fill('30');
      await d.getByRole('button', { name: 'Simpan Pemeriksaan ANC' }).click();
      await toast(p, 'Pemeriksaan ANC tersimpan');
      await d.waitFor({ state: 'hidden' });
      await bukaTab(p, /Penyuluhan/);
      await expect(terlihat(p.locator('div.cursor-pointer', { hasText: BB.nama })).first()).toBeVisible();
      return `TD 120/80, TTD 30 tablet tersimpan; ${BB.nama} pindah ke antrean Penyuluhan (Langkah 5).`;
    });

    // ------------------------------------------------------------ Langkah 5 dan petugas gizi
    await tc('UAT-KDR-04', 'Penyuluhan dan monitoring MPASI (Langkah 5)', 'kader', async (p) => {
      await bukaTab(p, /Penyuluhan/);
      const d = await bukaKartu(p, BL.nama);
      await d.locator('input[name="edukasi"]').check();
      await d.getByText('Monitoring MPASI').first().waitFor({ timeout: 20000 });
      for (const item of ['evaluasi_asi', 'mpasi_sereal', 'mpasi_susu', 'mpasi_telur', 'mpasi_buah_sayur_vita']) {
        await d.locator(`label:has(input[name="${item}"])`).click();
      }
      await d.getByRole('button', { name: 'Simpan Evaluasi & Edukasi' }).click();
      await d.waitFor({ state: 'hidden' });
      await bukaTab(p, /Selesai/);
      await expect(terlihat(p.locator('div.cursor-pointer', { hasText: BL.nama })).first()).toBeVisible();
      return `Edukasi dan 5 kelompok MPASI (ASI, biji-bijian, susu, telur, buah/sayur kaya vit. A) disimpan; ${BL.nama} tampil di tab Selesai.`;
    });
    await tc('UAT-PGZ-01', 'Memantau antrean pelayanan', 'petugas_gizi', async (p) => {
      await bukaTab(p, /Selesai/);
      const d = await bukaKartu(p, BL.nama);
      // Tunggu isi panel selesai dimuat; menghitung saat spinner masih tampil memberi lulus palsu.
      await d.locator('.animate-spin').first().waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
      await d.locator('input[type="checkbox"]').first().waitFor({ timeout: 30000 });
      const isian = await d.locator('input:not([type="hidden"])').count();
      const isianAktif = await d.locator('input:not([disabled]):not([type="hidden"])').count();
      const tombolSimpan = await d.getByRole('button', { name: /Simpan|Konfirmasi/ }).count();
      expect(isian).toBeGreaterThan(0);
      expect(tombolSimpan).toBe(0);
      expect(isianAktif).toBe(0);
      return `Panel kunjungan ${BL.nama} tampil dalam mode baca saja: ${isian} isian semuanya nonaktif dan tidak ada tombol simpan.`;
    });
    await tc('UAT-PGZ-02', 'Melihat dan memperbaiki evaluasi MPASI hari ini', 'petugas_gizi', async (p) => {
      await p.goto('/mpasi'); await tenang(p);
      await terlihat(p.getByPlaceholder(/Cari/)).first().fill(BL.nik);
      await tenang(p, 900);
      await terlihat(p.getByRole('button', { name: 'Kelola MPASI' })).first().click();
      await terlihat(p.locator('button:has(svg.lucide-pencil)')).first().click();
      const e = p.getByRole('dialog', { name: 'Edit Monitoring MPASI' });
      await e.locator('#mpasi_kacang').click();
      await e.getByRole('button', { name: 'Simpan Evaluasi' }).click();
      await toast(p, 'Evaluasi MPASI berhasil diperbarui');
      return `Evaluasi MPASI ${BL.nama} hari ini dibuka lewat "Kelola MPASI"; kacang-kacangan ditambahkan dan pesan "Evaluasi MPASI berhasil diperbarui!" tampil.`;
    });
    await tc('UAT-PGZ-03', 'Mengunduh ekspor Format 3 MPASI', 'petugas_gizi', async (p) => {
      const f = await unduh(p, D.posyandu, 'Format 3: Monitoring MPASI', 'PGZ-03');
      return `Berkas ${path.basename(f)} terunduh (${fs.statSync(f).size} byte) dan pesan berhasil tampil.`;
    });

    // ------------------------------------------------------------ R05 Bidan (akhir sesi)
    await tc('UAT-BDN-05', 'Mencatat persalinan', 'bidan', async (p) => {
      const S = D.bumil_persalinan;
      await cariSasaran(p, 'bumil', S.nik);
      await kebab(p, 'Catat Persalinan / Tutup');
      const d = p.getByRole('dialog', { name: 'Tutup Kehamilan Aktif' });
      await d.locator('#status').selectOption('selesai');
      await d.locator('#tempat_persalinan').fill('Puskesmas');
      await d.getByRole('button', { name: 'Tutup Kehamilan' }).click();
      await p.getByRole('button', { name: 'Ya, Tutup Kehamilan' }).click();
      await toast(p, 'Kehamilan berhasil ditutup');
      return `${S.nama} (usia kehamilan ${S.usia_kehamilan_minggu} minggu): persalinan hari ini di Puskesmas dicatat; pesan "Kehamilan berhasil ditutup dengan status: Selesai/Melahirkan." tampil.`;
    });
    await tc('UAT-BDN-06', 'Menghapus data sasaran dengan alasan', 'bidan', async (p) => {
      const S = D.balita_hapus;
      await cariSasaran(p, 'balita', S.nik);
      await kebab(p, 'Hapus Sasaran');
      const ya = p.getByRole('button', { name: 'Ya, Hapus' });
      await expect(ya).toBeDisabled();
      await p.locator('#alasan_hapus').selectOption('pindah');
      await expect(ya).toBeEnabled();
      await ya.click();
      await toast(p, 'berhasil dihapus');
      await tungguToastHilang(p);
      await tenang(p, 900);
      const sisa = await terlihat(p.getByText(S.nama)).count();
      expect(sisa).toBe(0);
      return `Tombol "Ya, Hapus" nonaktif sebelum alasan dipilih; dengan alasan "Pindah domisili / posyandu" ${S.nama} terhapus dan hilang dari daftar.`;
    });
    await tc('UAT-BDN-07', 'Menutup sesi', 'bidan', async (p) => {
      await p.goto('/kunjungan'); await tenang(p, 900);
      if (!(await terlihat(p.getByRole('button', { name: /Akhiri Sesi/ })).count())) await terlihat(p.getByText('Sesi Sedang Berjalan')).first().click();
      await terlihat(p.getByRole('button', { name: /Akhiri Sesi/ })).first().click();
      await p.getByRole('button', { name: 'Ya, Akhiri Sesi' }).click();
      let paksa = false;
      const tombolPaksa = p.getByRole('button', { name: 'Ya, Tutup Paksa Semuanya' });
      if (await tombolPaksa.waitFor({ timeout: 6000 }).then(() => true).catch(() => false)) {
        paksa = true;
        await p.screenshot({ path: path.join(OUT, 'UAT-BDN-07-peringatan.png') });
        await tombolPaksa.click();
      }
      await toast(p, /ditutup/);
      await tungguToastHilang(p);
      await bukaTab(p, /Pendaftaran/);
      await expect(terlihat(p.getByRole('button', { name: 'Kunjungan Rumah' })).first()).toBeVisible();
      return `Sesi ditutup${paksa ? ' (muncul peringatan kunjungan menggantung karena masih ada sasaran di antrean, lalu tutup paksa)' : ''}; daftar tidak hadir menampilkan tombol "Kunjungan Rumah".`;
    });

    // ------------------------------------------------------------ Kunjungan rumah
    async function mulaiKunjunganRumah(p: Page, nik: string) {
      await bukaTab(p, /Pendaftaran/);
      await terlihat(p.getByRole('listitem').filter({ hasText: nik })).first().getByRole('button', { name: 'Kunjungan Rumah' }).click();
      await p.getByRole('button', { name: 'Ya, Mulai Kunjungan Rumah' }).click();
      await toast(p, 'Mode Sweeping dimulai');
      const d = p.getByRole('dialog').filter({ hasText: 'Mode Sweeping' });
      await d.waitFor();
      await tenang(p, 600);
      return d;
    }
    await tc('UAT-NKS-03', 'Kunjungan rumah untuk sasaran yang tidak hadir', 'nakes', async (p) => {
      const S = D.bumil_mangkir;
      const d = await mulaiKunjunganRumah(p, S.nik);
      await d.locator('input[name="berat"]').fill('57');
      await d.locator('input[name="tinggi"]').fill('152');
      await d.locator('input[name="lila"]').fill('24.5');
      await d.getByRole('button', { name: 'Simpan Pengukuran' }).click();
      await toast(p, /Pengukuran Bumil berhasil disimpan/);
      await d.getByRole('button', { name: 'Konfirmasi Selesai Catat KIA' }).click();
      await toast(p, 'Pencatatan Buku KIA selesai');
      await d.locator('input[name="tekanan_darah"]').fill('110/70');
      await d.locator('input[name="ttd_diterima"]').fill('30');
      await d.getByRole('button', { name: 'Simpan Pemeriksaan ANC' }).click();
      await toast(p, 'Pemeriksaan ANC tersimpan');
      await d.getByRole('button', { name: 'Tutup Kunjungan (Selesai)' }).click();
      await toast(p, /ANC tuntas/);
      return `${S.nama}: "Mode Sweeping" dimulai dari daftar tidak hadir; Langkah 2-5 diisi berurutan dalam satu panel sampai "Penyuluhan selesai. ANC tuntas!".`;
    });
    await tc('UAT-KDR-06', 'Kunjungan rumah balita yang tidak hadir', 'kader', async (p) => {
      const S = D.balita_mangkir;
      const d = await mulaiKunjunganRumah(p, S.nik);
      await d.locator('input[name="berat"]').fill('11.5');
      await d.locator('input[name="tinggi"]').fill('85');
      await d.locator('select[name="cara_ukur"]').selectOption('berdiri');
      await d.locator('input[name="lila"]').fill('15');
      await d.locator('input[name="lingkar_kepala"]').fill('47');
      await d.locator('select[name="pitting_edema"]').selectOption('4');
      await d.getByRole('button', { name: 'Simpan Pengukuran' }).click();
      await toast(p, 'Pengukuran berhasil disimpan');
      await d.getByRole('button', { name: 'Konfirmasi Selesai Catat KIA' }).click();
      await toast(p, 'Pencatatan Buku KIA selesai');
      await d.locator('input[name="checklist_perkembangan_lengkap"]').check();
      await d.getByRole('button', { name: 'Simpan Tindakan' }).click();
      await toast(p, 'Tindakan medis tersimpan');
      await d.locator('input[name="edukasi"]').check();
      await d.getByRole('button', { name: 'Simpan Evaluasi & Edukasi' }).click();
      await toast(p, /Kunjungan tuntas/);
      return `${S.nama} (${S.umur_bulan} bulan): kunjungan rumah diisi Langkah 2-5 oleh kader sampai "Penyuluhan selesai. Kunjungan tuntas!".`;
    });

    // ------------------------------------------------------------ Dasbor dan ekspor
    await tc('UAT-KPS-04', 'Melihat dasbor kinerja posyandu', 'kepala_puskesmas', async (p) => {
      await p.goto('/dashboard'); await tenang(p, 1500);
      await expect(terlihat(p.getByText('Ringkasan Kinerja')).first()).toBeVisible();
      const ds = (await terlihat(p.getByText(/terdata dari \d+ sasaran/)).first().textContent())?.trim();
      return `Dasbor tampil tanpa galat: Ringkasan Kinerja, partisipasi D/S (contoh: "${ds}"), grafik, dan Total Sasaran Aktif per posyandu.`;
    });
    await tc('UAT-KPS-05', 'Mengunduh ekspor e-PPGBM Format 1', 'kepala_puskesmas', async (p) => {
      const f = await unduh(p, D.posyandu, 'Format 1: Identitas Balita', 'KPS-05');
      return `Berkas ${path.basename(f)} terunduh (${fs.statSync(f).size} byte).`;
    });
    await tc('UAT-KGZ-04', 'Mengunduh ekspor Format 3 MPASI', 'koordinator_gizi', async (p) => {
      const f = await unduh(p, D.posyandu, 'Format 3: Monitoring MPASI', 'KGZ-04');
      const isi = json(artisan(`tinker --env=e2e --execute="require 'E:/laragon/www/web-posyandu-ilp/tests-ta/baca-ekspor.php';"`,
        { TA_FILE: f, TA_TEMPLATE: TEMPLATE_MPASI, TA_NIK: BL.nik }));
      expect(isi.baris_nik).not.toBeNull();
      return `Berkas terunduh: ${isi.jumlah_kolom} kolom (sama dengan template: ${isi.sama_dengan_template ? 'ya' : 'tidak'}), ${isi.jumlah_baris_data} baris; memuat evaluasi ${BL.nama} tanggal ${isi.baris_nik.tgl_monitoring} (kacang = ${isi.baris_nik.kacang} sesudah PGZ-02).`;
    });

    for (const p of Object.values(halaman)) await p.context().close();
    fs.writeFileSync(path.join(OUT, 'hasil-gladi.json'), JSON.stringify({
      dijalankan: new Date().toISOString(),
      commit_be: execSync('git rev-parse --short HEAD', { cwd: BE_DIR }).toString().trim(),
      commit_fe: execSync('git rev-parse --short HEAD').toString().trim(),
      perangkat: 'Pixel 7 (emulasi Chromium, 412x839)',
      posyandu: D.posyandu, akun: A, hasil,
    }, null, 2));
    const gagal = hasil.filter((h) => h.status !== 'Sesuai');
    expect(gagal.map((h) => `${h.id}: ${h.pengamatan}`)).toEqual([]);
  });
});
