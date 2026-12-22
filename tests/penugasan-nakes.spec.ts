import { test, expect } from '@playwright/test';
import { API_HOST, tanggalRelatif, geserTanggalSesi } from './helpers/e2e';

/**
 * Nakes tidak terikat ke posyandu, hanya ke jadwal. Skenario: nakes bertugas di Posyandu A
 * HARI INI dan Posyandu B di tanggal lain bulan ini. Setelah login, widget sesi harus otomatis
 * memilih A (ada sesi hari ini) dan dropdown menampilkan kedua posyandu beserta tanggal sesinya.
 */

const formatPendek = (yyyyMmDd: string) => {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(y, m - 1, d));
};

async function getToken(request: any, username: string) {
  const res = await request.post(`${API_HOST}/api/v1/auth/login`, { data: { username, password: 'password123' } });
  if (!res.ok()) throw new Error(`Login gagal ${username}: ${await res.text()}`);
  return (await res.json()).data.access_token;
}

test.describe('Penugasan Nakes lewat jadwal (UI)', () => {
  const ts = Date.now().toString().slice(-7);
  const namaA = `Posyandu NakesA ${ts}`;
  const namaB = `Posyandu NakesB ${ts}`;
  const nakesUsername = `nakes_ui_${ts}`;
  const tanggalA = tanggalRelatif(0);
  // Tanggal lain di bulan yang sama dengan hari ini.
  const tanggalB = tanggalRelatif(new Date().getDate() > 15 ? -10 : 10);

  test.beforeAll(async ({ request }) => {
    const adminToken = await getToken(request, 'admin');
    const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

    const buatPosyandu = async (nama: string) => {
      const res = await request.post(`${API_HOST}/api/v1/master/posyandu`, {
        headers: auth(adminToken), data: { nama_posyandu: nama, alamat_lengkap: 'Alamat', nagari_id: 1 },
      });
      return (await res.json()).data.id;
    };
    const posA = await buatPosyandu(namaA);
    const posB = await buatPosyandu(namaB);

    const resUser = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: auth(adminToken),
      data: { username: nakesUsername, password: 'password123', nama_lengkap: `Nakes UI ${ts}`, jenis_kelamin: 'P', role: 'nakes' },
    });
    const nakesId = (await resUser.json()).data.id;

    const kiToken = await getToken(request, 'koord_imunisasi');
    const kpsToken = await getToken(request, 'kepala_puskesmas');
    // Jadwal B dibuat untuk besok (API menolak tanggal lampau; dulu 'hari ini - 10' gagal setiap
    // tanggal 16 ke atas), lalu digeser ke tanggal B setelah disetujui.
    for (const [posyanduId, tanggal, geserKe] of [[posA, tanggalA, null], [posB, tanggalRelatif(1), tanggalB]] as const) {
      const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
        headers: auth(kiToken), data: { posyandu_id: posyanduId, tanggal_sesi: tanggal, petugas: [nakesId] },
      });
      if (!res.ok()) throw new Error(`Gagal membuat jadwal: ${await res.text()}`);
      const jadwalId = (await res.json()).data.id;
      await request.patch(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalId}/approve`, {
        headers: auth(kpsToken), data: { status_acc: 'disetujui' },
      });
      if (geserKe) geserTanggalSesi(jadwalId, geserKe);
    }
  });

  test('Widget memilih otomatis posyandu dengan sesi hari ini dan menampilkan tanggal penugasan', { tag: '@browser' }, async ({ page }) => {
    await page.goto('/login');
    await page.locator('#username').fill(nakesUsername);
    await page.locator('#password').fill('password123');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page).toHaveURL(/.*\/kunjungan/, { timeout: 15000 });

    // Bukan lagi "Belum Ada Penugasan"; posyandu A (sesi hari ini) terpilih otomatis.
    await expect(page.getByText('Belum Ada Penugasan')).toHaveCount(0);
    const pemicu = page.getByRole('combobox').filter({ hasText: namaA });
    await expect(pemicu).toContainText(`${namaA} (${formatPendek(tanggalA)})`, { timeout: 15000 });

    // Dropdown memuat kedua penugasan beserta tanggalnya.
    await pemicu.click();
    const opsiB = page.getByRole('option', { name: `${namaB} (${formatPendek(tanggalB)})` });
    await expect(opsiB).toBeVisible();

    // Pilihan manual dihormati selama widget terbuka (tidak langsung ditimpa kembali ke A).
    await opsiB.click();
    await expect(page.getByRole('combobox').filter({ hasText: namaB })).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page.getByRole('combobox').filter({ hasText: namaB })).toBeVisible();

    // Saat dibuka lagi, posyandu dengan sesi hari ini (A) dipilih kembali walau terakhir memilih B.
    await page.reload();
    await expect(page.getByRole('combobox').filter({ hasText: namaA })).toBeVisible({ timeout: 15000 });
  });
});
