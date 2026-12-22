import { expect, test, type Page, type Route } from '@playwright/test';

const semuaPeran = [
  'admin', 'kepala_puskesmas', 'koordinator_imunisasi', 'koordinator_gizi',
  'bidan', 'nakes', 'petugas_gizi', 'kader',
] as const;

type Peran = typeof semuaPeran[number];
type TanganiApi = (request: Route, url: URL) => Promise<void>;

const posyandu = { id: 1, nama_posyandu: 'Posyandu Uji Disetujui', nagari_id: 1 };
const nagari = { id: 1, nama_nagari: 'Nagari Uji' };
const hariUji = '2026-12-04';

async function balas(route: Route, data: unknown, status = 200) {
  await route.fulfill({ status, json: { success: true, data } });
}

async function masukDenganFixture(page: Page, role: Peran, tangani: TanganiApi) {
  const user = { id: 11, username: 'pengguna_uji', nama_lengkap: 'Pengguna Uji', role, posyandus: [posyandu] };

  await page.clock.setFixedTime(new Date(hariUji + 'T09:00:00+07:00'));
  await page.addInitScript((user) => {
    localStorage.setItem('posyandu-auth-storage', JSON.stringify({
      version: 0,
      state: { user, token: 'token-fixture', isAuthenticated: true, activePosyanduId: null },
    }));
  }, user);
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    switch (url.pathname) {
      case '/api/v1/auth/me':
        return balas(route, user);
      case '/api/v1/master/posyandu':
        return balas(route, [posyandu]);
      case '/api/v1/master/nagari':
        return balas(route, [nagari]);
      default:
        return tangani(route, url);
    }
  });
}

for (const role of semuaPeran) {
  test('UI-KF-13 kalender terbuka untuk ' + role, async ({ page }) => {
    const disetujui = { id: 21, posyandu_id: posyandu.id, posyandu, tanggal_sesi: hariUji, status: 'terjadwal', status_acc: 'disetujui' };
    const menunggu = { ...disetujui, id: 22, status_acc: 'menunggu', posyandu: { ...posyandu, nama_posyandu: 'Posyandu Uji Menunggu' } };

    await masukDenganFixture(page, role, async (route, url) => {
      if (url.pathname === '/api/v1/jadwal-posyandu') return balas(route, [disetujui, menunggu]);
      if (url.pathname === '/api/v1/jadwal-mpasi') {
        return balas(route, [{ id: 31, status_acc: 'disetujui', jadwal_posyandu: disetujui }]);
      }
      await route.abort('blockedbyclient');
    });

    await page.goto('/kalender');
    await expect(page.getByRole('heading', { name: 'Kalender Operasional' })).toBeVisible();
    await expect(page.getByTitle(posyandu.nama_posyandu)).toBeVisible();
    await expect(page.getByTitle('Ada Monitoring MPASI')).toBeVisible();
    await expect(page.getByTitle(menunggu.posyandu.nama_posyandu)).toHaveCount(0);
    await page.getByTitle(posyandu.nama_posyandu).click();
    await expect(page.getByRole('dialog').getByText(posyandu.nama_posyandu, { exact: true })).toBeVisible();
  });
}

for (const role of ['bidan', 'kader'] as const) {
  test('UI-KF-17 tetap mendaftar ibu hamil untuk ' + role, async ({ page }) => {
    const nama = 'Ibu Fiktif';
    const lahir = '1995-05-12';
    const nik = '1301021234567811';
    let cekDobel = 0;
    const pendaftaran: unknown[] = [];
    const daftar: object[] = [];

    await masukDenganFixture(page, role, async (route, url) => {
      switch (url.pathname) {
        case '/api/v1/sasaran/check-duplikat':
          expect(url.searchParams.get('tipe')).toBe('ibu_hamil');
          expect(url.searchParams.get('nik')).toBe(nik);
          cekDobel += 1;
          return balas(route, [{ id: 42, nama, tgl_lahir: lahir, milik_sendiri: true, nama_posyandu: posyandu.nama_posyandu, nik_akhir: '1234' }]);
        case '/api/v1/sasaran/check-nik/' + nik:
          return balas(route, { is_exists: false });
        case '/api/v1/sasaran/bumil':
          if (route.request().method() === 'POST') {
            const payload = route.request().postDataJSON();
            pendaftaran.push(payload);
            const ibu = { ...payload, id: 43, posyandu, kehamilans: [] };
            daftar.push(ibu);
            return balas(route, ibu, 201);
          }
          return balas(route, { data: daftar, current_page: 1, last_page: 1, total: daftar.length });
        default:
          await route.abort('blockedbyclient');
      }
    });

    await page.goto('/sasaran?tab=bumil');
    await page.getByRole('button', { name: 'Tambah Ibu Hamil' }).click();
    const form = page.getByRole('dialog', { name: 'Pendaftaran Ibu Hamil Baru' });
    await expect(form).toBeVisible();
    await form.locator('#nik').fill(nik);
    await form.locator('#nama_ibu').fill(nama);
    await form.locator('#tanggal_lahir').fill(lahir);
    await form.locator('#kehamilan_ke').fill('1');
    await form.locator('#hpht_pendaftaran').fill('2026-10-04');
    await form.locator('#kepemilikan_buku_kia').selectOption('1');
    await form.locator('#alamat_lengkap').fill('Alamat fixture');
    await form.getByRole('button', { name: 'Daftarkan Ibu Hamil' }).click();

    const peringatan = page.getByRole('dialog', { name: 'Kemungkinan Sudah Terdaftar' });
    await expect(peringatan).toBeVisible();
    expect(cekDobel).toBe(1);
    expect(pendaftaran).toHaveLength(0);
    await peringatan.getByRole('button', { name: 'Bukan orang yang sama, tetap daftar' }).click();

    await expect(page.getByText('Data ibu hamil berhasil didaftarkan.')).toBeVisible();
    expect(cekDobel).toBe(1);
    expect(pendaftaran).toEqual([expect.objectContaining({ nik, nama_ibu: nama, posyandu_id: posyandu.id })]);
    await expect(peringatan).toHaveCount(0);
  });
}

for (const role of ['bidan', 'kader'] as const) {
  test('UI-KF-17 tetap mendaftar balita untuk ' + role, async ({ page }) => {
    const nik = '1301021234567892';
    const lahir = '2025-11-04';
    const nikOrtu = '1301021234567893';
    let cekDobel = 0;
    const pendaftaran: unknown[] = [];

    await masukDenganFixture(page, role, async (route, url) => {
      switch (url.pathname) {
        case '/api/v1/sasaran/check-duplikat':
          expect(url.searchParams.get('tipe')).toBe('balita');
          expect(url.searchParams.get('nik_ortu')).toBe(nikOrtu);
          expect(url.searchParams.get('tgl_lahir')).toBe(lahir);
          cekDobel += 1;
          return balas(route, [{
            id: 52, nama: 'Balita Lama', tgl_lahir: lahir, milik_sendiri: true,
            nama_posyandu: posyandu.nama_posyandu, nik_akhir: '1234',
          }]);
        case '/api/v1/sasaran/check-nik/' + nik:
          return balas(route, { is_exists: false });
        case '/api/v1/sasaran/balita':
          if (route.request().method() === 'POST') {
            const payload = route.request().postDataJSON();
            pendaftaran.push(payload);
            return balas(route, { ...payload, id: 53, posyandu }, 201);
          }
          return balas(route, { data: [], current_page: 1, last_page: 1, total: 0 });
        default:
          await route.abort('blockedbyclient');
      }
    });

    await page.goto('/sasaran?tab=balita');
    await page.getByRole('button', { name: 'Tambah Balita' }).click();
    const form = page.getByRole('dialog').filter({ has: page.locator('#berat_lahir') });
    const dataForm = {
      nik, nama_anak: 'Balita Uji Baru', tgl_lahir: lahir, anak_ke: '2', usia_hamil: '39',
      berat_lahir: '3.2', nama_ortu: 'Orang Tua Uji', nik_ortu: nikOrtu, alamat_lengkap: 'Alamat fixture',
    };
    for (const [id, nilai] of Object.entries(dataForm)) await form.locator('#' + id).fill(nilai);
    await form.locator('#jenis_kelamin').selectOption('L');
    await form.getByRole('button', { name: 'Daftarkan Balita' }).click();

    const peringatan = page.getByRole('dialog', { name: 'Kemungkinan Sudah Terdaftar' });
    await expect(peringatan).toBeVisible();
    expect(cekDobel).toBe(1);
    expect(pendaftaran).toHaveLength(0);
    await peringatan.getByRole('button', { name: 'Bukan orang yang sama, tetap daftar' }).click();

    await expect(page.getByText(/balita.*berhasil didaftarkan/i)).toBeVisible();
    expect(cekDobel).toBe(1);
    expect(pendaftaran).toEqual([expect.objectContaining({ nik, tgl_lahir: lahir, posyandu_id: posyandu.id })]);
    await expect(peringatan).toHaveCount(0);
  });
}

for (const role of ['petugas_gizi', 'koordinator_gizi'] as const) {
  test('UI-KF-36 matriks memperlihatkan riwayat dan status triwulan untuk ' + role, async ({ page }) => {
    const nama = 'Balita Fiktif Matriks';
    const balita = {
      id: 81,
      nik: '1301021234567891',
      nama_anak: nama,
      tgl_lahir: '2025-11-04',
      posyandu,
      evaluasi_mpasi: [
        { id: 72, tanggal_monitoring: hariUji },
        { id: 71, tanggal_monitoring: '2026-08-04' },
      ],
    };

    await masukDenganFixture(page, role, async (route, url) => {
      if (url.pathname === '/api/v1/sasaran/balita') {
        expect(url.searchParams.get('age_range')).toBe('6-23');
        expect(url.searchParams.get('include_mpasi')).toBe('true');
        return balas(route, { data: [balita], current_page: 1, last_page: 1, total: 1 });
      }
      await route.abort('blockedbyclient');
    });

    await page.goto('/mpasi');
    await expect(page.getByRole('heading', { name: 'Monitoring MPASI' })).toBeVisible();
    const baris = page.getByRole('row').filter({ hasText: nama });
    await expect(baris.getByTitle(/Pemeriksaan ke-1:.*TW3 2026/)).toBeVisible();
    await expect(baris.getByTitle(/Pemeriksaan ke-2:.*TW4 2026/)).toBeVisible();
    await expect(baris.getByText('Sudah', { exact: true })).toBeVisible();
  });
}
