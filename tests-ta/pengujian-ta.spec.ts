import { test, expect, type Browser, type Page, type APIRequestContext } from '@playwright/test';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { API_HOST } from '../tests/helpers/e2e';

/**
 * Pengujian untuk laporan tugas akhir: 3 test case black-box lewat UI, dengan screenshot dan
 * catatan pengamatan nyata (hasil.json). Dijalankan terhadap lingkungan e2e TERISOLASI dengan
 * DB hasil seeder segar (lihat tests-ta/README.md), bukan DB dev.
 *
 * TC1 Pelayanan balita Meja 1-5 (check-in sampai selesai, termasuk monitoring MPASI).
 * TC2 Aturan MPASI sekali per triwulan: balita yang sudah dievaluasi triwulan ini di posyandu
 *     asal, lalu pindah, tidak dievaluasi lagi di posyandu baru.
 * TC3 Ekspor e-PPGBM Format 3 (MPASI): file terunduh, judul kolom sama dengan template resmi,
 *     dan memuat hasil TC1.
 */

const OUT = process.env.TA_OUT ?? 'E:\\laragon\\www\\SIPOSYA-TA';
const TEMPLATE_MPASI = process.env.TA_TEMPLATE_MPASI ?? 'E:\\laragon\\www\\SIPOSYA-TA\\contoh_format_mpasi.xls';
const BE_DIR = 'E:\\laragon\\www\\api-posyandu-ilp';
const PHP_BIN = 'E:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe';
const PASSWORD = 'password123'; // kata sandi akun uji dari SystemUserSeeder (DB e2e)

const hasil: Record<string, unknown> = {};
let data: any;

function tinkerJson(script: string, env: Record<string, string> = {}): any {
  const out = execSync(
    `"${PHP_BIN}" artisan tinker --env=e2e --execute="require '${script.replace(/\\/g, '/')}';"`,
    { cwd: BE_DIR, env: { ...process.env, ...env } },
  ).toString();
  const json = out.match(/JSON:(\{.*\})/);
  if (!json) throw new Error(`Output tidak berisi JSON: ${out}`);
  return JSON.parse(json[1]);
}

async function token(request: APIRequestContext, username: string): Promise<string> {
  const res = await request.post(`${API_HOST}/api/v1/auth/login`, { data: { username, password: PASSWORD } });
  if (!res.ok()) throw new Error(`Login API gagal ${username}: ${await res.text()}`);
  return (await res.json()).data.access_token;
}

async function api(request: APIRequestContext, method: 'post' | 'put' | 'delete' | 'get', url: string, username: string, body?: object) {
  const res = await request[method](`${API_HOST}/api/v1${url}`, {
    headers: { Authorization: `Bearer ${await token(request, username)}`, Accept: 'application/json' },
    data: body,
  });
  if (!res.ok()) throw new Error(`${method.toUpperCase()} ${url} (${username}) gagal: ${res.status()} ${await res.text()}`);
  return res.json();
}

async function loginUi(browser: Browser, username: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2, acceptDownloads: true });
  const page = await ctx.newPage();
  await page.goto('/login');
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15000 });
  return page;
}

async function bukaTab(page: Page, nama: RegExp) {
  if (!/\/kunjungan/.test(page.url())) await page.goto('/kunjungan');
  await page.getByRole('tab', { name: nama }).click();
}

async function bukaKartu(page: Page, nama: string) {
  await page.locator('div.cursor-pointer', { hasText: nama }).first().click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  return drawer;
}

async function tungguToastHilang(page: Page) {
  await page.waitForTimeout(500);
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 10000 });
}

const simpan = (nama: string) => path.join(OUT, nama);

test.describe.serial('Pengujian TA (3 test case)', () => {
  test.beforeAll(async ({ request }) => {
    fs.mkdirSync(OUT, { recursive: true });
    data = tinkerJson(path.resolve('tests-ta/siapkan-data.php'));

    // Prasyarat lewat API: bidan membuka sesi hari ini.
    await api(request, 'post', '/jadwal-posyandu/start', data.bidan, { posyandu_id: data.posyandu_id });

    // Prasyarat TC2: balita pindah posyandu (dihapus di asal, diaktifkan kader tujuan), lalu
    // Langkah 1-4 dilalui lewat API; hanya Langkah 5 yang diuji di UI.
    await api(request, 'delete', `/sasaran/balita/${data.tc2.id}`, data.tc2.bidan_asal, { alasan_hapus: 'pindah' });
    await api(request, 'post', '/sasaran/balita/restore-mutasi', data.kader, { nik: data.tc2.nik, posyandu_id: data.posyandu_id });
    const kunj = (await api(request, 'post', '/kunjungan/balita/check-in', data.kader, { id: data.tc2.id })).data;
    await api(request, 'put', `/kunjungan/balita/${kunj.id}/ukur`, data.kader, { berat: 9.1, tinggi: 74.0, cara_ukur: 'terlentang', lila: 14.5, lingkar_kepala: 45.0, pitting_edema: 4 });
    await api(request, 'put', `/kunjungan/balita/${kunj.id}/catat`, data.kader);
    await api(request, 'put', `/kunjungan/balita/${kunj.id}/tindakan`, data.bidan, { vit_a: false, imunisasi: false, checklist_perkembangan_lengkap: true, obat_cacing: false, rujuk: false });
    data.tc2.kunjungan_id = kunj.id;

    hasil.dijalankan = new Date().toISOString();
    hasil.commit_be = execSync('git rev-parse --short HEAD', { cwd: BE_DIR }).toString().trim();
    hasil.commit_fe = execSync('git rev-parse --short HEAD').toString().trim();
    hasil.prasyarat = data;
  });

  test.afterAll(() => {
    fs.writeFileSync(simpan('hasil.json'), JSON.stringify(hasil, null, 2));
  });

  test('TC1 Pelayanan balita Langkah 1-5 sampai selesai', async ({ browser }) => {
    const nama = data.tc1.nama;
    const kader = await loginUi(browser, data.kader);

    // Langkah 1: check-in.
    await bukaTab(kader, /Pendaftaran/);
    const kartu = kader.getByRole('listitem').filter({ hasText: data.tc1.nik });
    await kartu.getByRole('button', { name: 'Hadir' }).click();
    await kader.getByRole('button', { name: 'Ya, Catat Hadir' }).click();
    await tungguToastHilang(kader);

    // Langkah 2: pengukuran.
    await bukaTab(kader, /Pengukuran/);
    let drawer = await bukaKartu(kader, nama);
    await drawer.locator('input[name="berat"]').fill('8.4');
    await drawer.locator('input[name="tinggi"]').fill('70.5');
    await drawer.locator('select[name="cara_ukur"]').selectOption('terlentang');
    await drawer.locator('input[name="lila"]').fill('14.2');
    await drawer.locator('input[name="lingkar_kepala"]').fill('44');
    await drawer.locator('select[name="pitting_edema"]').selectOption('4');
    await drawer.getByRole('button', { name: 'Simpan Pengukuran' }).click();
    await expect(drawer).toBeHidden();
    await tungguToastHilang(kader);

    // Langkah 3: pencatatan KIA.
    await bukaTab(kader, /Pencatatan/);
    drawer = await bukaKartu(kader, nama);
    await drawer.getByRole('button', { name: 'Konfirmasi Selesai Catat KIA' }).click();
    await expect(drawer).toBeHidden();

    // Langkah 4: tindakan oleh bidan (kader tidak berwenang di sesi live).
    const bidan = await loginUi(browser, data.bidan);
    await bukaTab(bidan, /Pelayanan/);
    drawer = await bukaKartu(bidan, nama);
    await drawer.locator('input[name="checklist_perkembangan_lengkap"]').check();
    await drawer.getByRole('button', { name: 'Simpan Tindakan' }).click();
    await expect(drawer).toBeHidden();

    // Langkah 5: edukasi + monitoring MPASI (jadwal MPASI sesi ini disetujui).
    await bukaTab(kader, /Penyuluhan/);
    drawer = await bukaKartu(kader, nama);
    await drawer.locator('input[name="edukasi"]').check();
    for (const item of ['evaluasi_asi', 'mpasi_sereal', 'mpasi_susu', 'mpasi_daging_unggas', 'mpasi_telur', 'mpasi_buah_sayur_vita']) {
      await drawer.locator(`label:has(input[name="${item}"])`).click();
    }
    await drawer.getByRole('button', { name: 'Simpan Evaluasi & Edukasi' }).click();
    await expect(drawer).toBeHidden();
    await tungguToastHilang(kader);

    // Hasil: kunjungan ada di tab Selesai; drawer menampilkan data tersimpan (Langkah 5 + MPASI).
    await bukaTab(kader, /Selesai/);
    drawer = await bukaKartu(kader, nama);
    await expect(drawer.getByRole('heading', { name: 'Langkah 5: Penyuluhan' })).toBeVisible();
    await expect(drawer.getByRole('checkbox', { name: 'Telur' })).toBeChecked();
    await expect(drawer.getByRole('checkbox', { name: 'Kacang-kacangan' })).not.toBeChecked();
    await kader.waitForTimeout(800);
    await kader.screenshot({ path: simpan('TC1-pelayanan-balita-selesai.png') });

    const riwayat = await api(kader.request, 'get', `/monitoring-mpasi/balita/${data.tc1.id}`, data.kader);
    hasil.tc1 = {
      evaluasi_mpasi_hari_ini: riwayat.data.filter((e: any) => e.tanggal_monitoring === data.tanggal).length,
      teks_drawer: (await drawer.innerText()).slice(0, 1500),
    };
  });

  test('TC2 Balita yang sudah dievaluasi MPASI triwulan ini tidak dievaluasi lagi', async ({ browser }) => {
    const kader = await loginUi(browser, data.kader);
    await bukaTab(kader, /Penyuluhan/);
    const drawer = await bukaKartu(kader, data.tc2.nama);

    // Riwayat MPASI dimuat terpisah setelah drawer terbuka.
    const lencana = drawer.getByText('Sudah Dievaluasi Triwulan Ini');
    await expect(lencana).toBeVisible({ timeout: 20000 });
    await expect(drawer.locator('input[name="mpasi_sereal"]')).toBeDisabled();
    await lencana.scrollIntoViewIfNeeded();
    await kader.waitForTimeout(800);
    await kader.screenshot({ path: simpan('TC2-mpasi-sekali-per-triwulan.png') });

    // Edukasi tetap bisa diselesaikan; tidak ada evaluasi MPASI baru.
    await drawer.locator('input[name="edukasi"]').check();
    await drawer.getByRole('button', { name: 'Simpan Evaluasi & Edukasi' }).click();
    await expect(drawer).toBeHidden();

    const riwayat = await api(kader.request, 'get', `/monitoring-mpasi/balita/${data.tc2.id}`, data.kader);
    const kunjungan = await api(kader.request, 'get', `/kunjungan/balita/${data.tc2.kunjungan_id}`, data.kader);
    hasil.tc2 = {
      lencana_tampil: true,
      ceklis_mpasi_nonaktif: true,
      jumlah_evaluasi_sebelum: data.tc2.jumlah_evaluasi,
      jumlah_evaluasi_sesudah: riwayat.data.length,
      status_kunjungan: kunjungan.data.status_pelayanan,
    };
  });

  test('TC3 Ekspor e-PPGBM Format 3 MPASI', async ({ browser }) => {
    const koordinator = await loginUi(browser, 'koord_gizi');
    await koordinator.goto('/laporan');

    await koordinator.getByRole('combobox').first().click();
    await koordinator.getByRole('option', { name: data.posyandu }).click();

    const kartu = koordinator.locator('div', { hasText: 'Format 3: Monitoring MPASI' }).filter({ has: koordinator.getByRole('button', { name: /Unduh Excel/ }) }).last();
    const [unduhan] = await Promise.all([
      koordinator.waitForEvent('download'),
      kartu.getByRole('button', { name: /Unduh Excel/ }).click(),
    ]);
    const file = simpan(`TC3-${unduhan.suggestedFilename()}`);
    await unduhan.saveAs(file);
    await expect(koordinator.getByText('Format 3: Monitoring MPASI berhasil diunduh!')).toBeVisible();
    await koordinator.waitForTimeout(300);
    await koordinator.screenshot({ path: simpan('TC3-ekspor-eppgbm-mpasi.png') });

    const isi = tinkerJson(path.resolve('tests-ta/baca-ekspor.php'), { TA_FILE: file, TA_TEMPLATE: TEMPLATE_MPASI, TA_NIK: data.tc1.nik });
    hasil.tc3 = { nama_file: unduhan.suggestedFilename(), ...isi };
    expect(isi.sama_dengan_template).toBe(true);
    expect(isi.baris_nik).not.toBeNull();
  });
});
