import { test, expect } from '@playwright/test';
import { API_HOST, artisan } from './helpers/e2e';

let adminToken: string;
let kpsToken: string;
let kiToken: string;
let kgToken: string;
let bidanMultiToken: string; // dibuat di beforeAll: bidan dengan posyandu 1 dan 2
let bidanSingleToken: string; // dibuat di beforeAll: bidan dengan posyandu 2 saja
let kaderToken: string;
let nakesToken: string;
let giziToken: string;

async function getToken(request: any, username: string) {
  const response = await request.post(`${API_HOST}/api/v1/auth/login`, {
    data: { username, password: 'password123' }
  });
  if (!response.ok()) {
    const body = await response.text();
    throw new Error(`Login failed for ${username}: ${body}`);
  }
  const body = await response.json();
  return body.data.access_token;
}

test.beforeAll(async ({ request }) => {
  adminToken = await getToken(request, 'admin');
  kpsToken = await getToken(request, 'kepala_puskesmas');
  kiToken = await getToken(request, 'koord_imunisasi');
  kgToken = await getToken(request, 'koord_gizi');
  // Bidan dibuat sendiri: pembagian posyandu bidan di seeder acak (bidan_6 kadang 1, kadang 2 posyandu).
  const ts = Date.now().toString().slice(-7);
  const buatBidan = async (username: string, posyanduIds: number[]) => {
    const res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { username, password: 'password123', nama_lengkap: `Bidan ${username}`, jenis_kelamin: 'P', role: 'bidan', posyandu_ids: posyanduIds }
    });
    if (!res.ok()) throw new Error(`Gagal membuat ${username}: ${await res.text()}`);
    return getToken(request, username);
  };
  bidanMultiToken = await buatBidan(`bdn_m11_multi_${ts}`, [1, 2]);
  bidanSingleToken = await buatBidan(`bdn_m11_single_${ts}`, [2]);
  kaderToken = await getToken(request, 'kader_1_1');
  nakesToken = await getToken(request, 'nakes_1');
  giziToken = await getToken(request, 'gizi_1');
});

test.describe.serial('Modul 11: Laporan, Dasbor & Layanan Latar Belakang', () => {

  // M11-01 Kepala Puskesmas berhasil melihat statistik total sasaran se-Kecamatan
  test('M11-01 Kepala Puskesmas berhasil melihat statistik total sasaran se-Kecamatan', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/dashboard/statistik-sasaran`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.type).toBe('nagari');
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
    expect(body.data[0]).toHaveProperty('nama_nagari');
    expect(body.data[0]).toHaveProperty('balitas_count');
    expect(body.data[0]).toHaveProperty('ibu_hamils_count');
    expect(body.data[0]).toHaveProperty('ibu_nifas_count');
  });

  // M11-02 Koordinator Imunisasi dan Koordinator Gizi berhasil melihat statistik sasaran global
  test('M11-02 Koordinator Imunisasi dan Koordinator Gizi berhasil melihat statistik sasaran global', async ({ request }) => {
    for (const token of [kiToken, kgToken]) {
      const res = await request.get(`${API_HOST}/api/v1/dashboard/statistik-sasaran`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.type).toBe('nagari');
      expect(Array.isArray(body.data)).toBe(true);
    }
  });

  // M11-03 Bidan Wilayah hanya melihat statistik sasaran Posyandu dalam wilayah kerjanya
  test('M11-03 Bidan Wilayah hanya melihat statistik sasaran Posyandu dalam wilayah kerjanya', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/dashboard/statistik-sasaran`, {
      headers: { Authorization: `Bearer ${bidanMultiToken}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.type).toBe('posyandu');
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data[0]).toHaveProperty('nama_posyandu');
    expect(body.data[0]).toHaveProperty('balitas_count');
  });

  // M11-04 Role tidak berwenang (Admin, Kader, Nakes, Petugas Gizi) ditolak akses statistik sasaran
  test('M11-04 Role tidak berwenang (Admin, Kader, Nakes, Petugas Gizi) ditolak akses statistik sasaran', async ({ request }) => {
    for (const token of [adminToken, kaderToken, nakesToken, giziToken]) {
      const res = await request.get(`${API_HOST}/api/v1/dashboard/statistik-sasaran`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(res.status()).toBe(403);
    }
  });

  // M11-05 Kepala Puskesmas & Koordinator berhasil memuat metrik kinerja kehadiran posyandu (D/S)
  test('M11-05 Kepala Puskesmas & Koordinator berhasil memuat metrik kinerja kehadiran posyandu (D/S)', async ({ request }) => {
    for (const token of [kpsToken, kiToken, kgToken]) {
      const res = await request.get(`${API_HOST}/api/v1/dashboard/kinerja-posyandu`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.data).toHaveProperty('periode');
      expect(body.data).toHaveProperty('balita');
      expect(body.data).toHaveProperty('ibu_hamil');
      expect(body.data).toHaveProperty('ibu_nifas');
      expect(body.data.balita).toHaveProperty('sasaran_s');
      expect(body.data.balita).toHaveProperty('datang_d');
      expect(body.data.balita).toHaveProperty('persentase_kehadiran');
    }
  });

  // M11-06 Bidan Wilayah berhasil memuat metrik kinerja kehadiran posyandu (D/S) untuk wilayahnya
  test('M11-06 Bidan Wilayah berhasil memuat metrik kinerja kehadiran posyandu (D/S) untuk wilayahnya', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/dashboard/kinerja-posyandu`, {
      headers: { Authorization: `Bearer ${bidanMultiToken}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data).toHaveProperty('balita');
    expect(body.data).toHaveProperty('ibu_hamil');
    expect(body.data).toHaveProperty('ibu_nifas');
  });

  // M11-07 Query parameter bulan/tahun di luar validasi menghasilkan error 422
  test('M11-07 Query parameter bulan/tahun di luar validasi menghasilkan error 422', async ({ request }) => {
    // Bulan 13
    const resBulan = await request.get(`${API_HOST}/api/v1/dashboard/kinerja-posyandu?bulan=13`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(resBulan.status()).toBe(422);

    // Tahun 1999
    const resTahun = await request.get(`${API_HOST}/api/v1/dashboard/kinerja-posyandu?tahun=1999`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(resTahun.status()).toBe(422);
  });

  // M11-08 Role tidak berwenang (Admin, Kader, Nakes, Petugas Gizi) ditolak akses kinerja posyandu
  test('M11-08 Role tidak berwenang (Admin, Kader, Nakes, Petugas Gizi) ditolak akses kinerja posyandu', async ({ request }) => {
    for (const token of [adminToken, kaderToken, nakesToken, giziToken]) {
      const res = await request.get(`${API_HOST}/api/v1/dashboard/kinerja-posyandu`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(res.status()).toBe(403);
    }
  });

  // M11-09 Role terlarang ekspor (Admin, Kader, Nakes) ditolak di seluruh endpoint ekspor e-PPGBM
  test('M11-09 Role terlarang ekspor (Admin, Kader, Nakes) ditolak di seluruh endpoint ekspor e-PPGBM', async ({ request }) => {
    const exportRoutes = [
      'format-1-balita-identitas',
      'format-2-balita-ukur',
      'format-3-balita-mpasi',
      'format-4-bumil-identitas',
      'format-5-bumil-anc',
      'format-6-nifas'
    ];

    for (const token of [adminToken, kaderToken, nakesToken]) {
      for (const route of exportRoutes) {
        const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/${route}?posyandu_id=1`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        expect(res.status()).toBe(403);
      }
    }
  });

  // M11-10 Role Global wajib memilih posyandu_id saat ekspor (gagal jika tanpa posyandu_id)
  test('M11-10 Role Global wajib memilih posyandu_id saat ekspor (gagal jika tanpa posyandu_id)', async ({ request }) => {
    for (const token of [kpsToken, kgToken, giziToken]) {
      const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-1-balita-identitas`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(res.status()).toBe(422);
      const body = await res.json();
      expect(body.message).toContain('Role ini wajib memilih parameter posyandu_id');
    }
  });

  // M11-11 Bidan Lokal (1 Posyandu) berhasil ekspor Format 1 (Balita Identitas) tanpa perlu parameter posyandu_id
  test('M11-11 Bidan Lokal (1 Posyandu) berhasil ekspor Format 1 (Balita Identitas) tanpa perlu parameter posyandu_id', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-1-balita-identitas`, {
      headers: { Authorization: `Bearer ${bidanSingleToken}` }
    });
    expect(res.status()).toBe(200);
    const contentType = res.headers()['content-type'] || '';
    expect(contentType).toMatch(/spreadsheet|excel|octet-stream/i);
    const body = await res.body();
    expect(body.length).toBeGreaterThan(0);
  });

  // M11-12 Bidan Lokal ditolak ekspor jika meminta posyandu_id di luar wilayah tugasnya
  test('M11-12 Bidan Lokal ditolak ekspor jika meminta posyandu_id di luar wilayah tugasnya', async ({ request }) => {
    // Bidan single ditugaskan di Posyandu 2, meminta Posyandu 1
    const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-1-balita-identitas?posyandu_id=1`, {
      headers: { Authorization: `Bearer ${bidanSingleToken}` }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Akses ditolak. Posyandu yang diminta berada di luar wilayah tugas Anda');
  });

  // M11-13 Bidan Multi-Posyandu wajib memilih posyandu_id (gagal jika tanpa posyandu_id)
  test('M11-13 Bidan Multi-Posyandu wajib memilih posyandu_id (gagal jika tanpa posyandu_id)', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-2-balita-ukur`, {
      headers: { Authorization: `Bearer ${bidanMultiToken}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Anda mengelola lebih dari 1 Posyandu. Silakan pilih Posyandu mana yang ingin diekspor');
  });

  // M11-14 Bidan Multi-Posyandu berhasil ekspor Format 2 (Balita Ukur) dengan posyandu_id valid
  test('M11-14 Bidan Multi-Posyandu berhasil ekspor Format 2 (Balita Ukur) dengan posyandu_id valid', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-2-balita-ukur?posyandu_id=1`, {
      headers: { Authorization: `Bearer ${bidanMultiToken}` }
    });
    expect(res.status()).toBe(200);
    const contentType = res.headers()['content-type'] || '';
    expect(contentType).toMatch(/spreadsheet|excel|octet-stream/i);
    const body = await res.body();
    expect(body.length).toBeGreaterThan(0);
  });

  // M11-15 Koordinator Gizi berhasil ekspor Format 3 (Balita MPASI) dengan parameter posyandu_id
  test('M11-15 Koordinator Gizi berhasil ekspor Format 3 (Balita MPASI) dengan parameter posyandu_id', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-3-balita-mpasi?posyandu_id=1`, {
      headers: { Authorization: `Bearer ${kgToken}` }
    });
    expect(res.status()).toBe(200);
    const contentType = res.headers()['content-type'] || '';
    expect(contentType).toMatch(/spreadsheet|excel|octet-stream/i);
    const body = await res.body();
    expect(body.length).toBeGreaterThan(0);
  });

  // M11-16 Bidan Wilayah berhasil ekspor Format 4 (Bumil Identitas)
  test('M11-16 Bidan Wilayah berhasil ekspor Format 4 (Bumil Identitas)', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-4-bumil-identitas?posyandu_id=1`, {
      headers: { Authorization: `Bearer ${bidanMultiToken}` }
    });
    expect(res.status()).toBe(200);
    const contentType = res.headers()['content-type'] || '';
    expect(contentType).toMatch(/spreadsheet|excel|octet-stream/i);
    const body = await res.body();
    expect(body.length).toBeGreaterThan(0);
  });

  // M11-17 Kepala Puskesmas berhasil ekspor Format 5 (Bumil ANC) dengan parameter posyandu_id
  test('M11-17 Kepala Puskesmas berhasil ekspor Format 5 (Bumil ANC) dengan parameter posyandu_id', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-5-bumil-anc?posyandu_id=1`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(res.status()).toBe(200);
    const contentType = res.headers()['content-type'] || '';
    expect(contentType).toMatch(/spreadsheet|excel|octet-stream/i);
    const body = await res.body();
    expect(body.length).toBeGreaterThan(0);
  });

  // M11-18 Petugas Gizi berhasil ekspor Format 6 (Ibu Nifas PNC) dengan parameter posyandu_id
  test('M11-18 Petugas Gizi berhasil ekspor Format 6 (Ibu Nifas PNC) dengan parameter posyandu_id', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-6-nifas?posyandu_id=1`, {
      headers: { Authorization: `Bearer ${giziToken}` }
    });
    expect(res.status()).toBe(200);
    const contentType = res.headers()['content-type'] || '';
    expect(contentType).toMatch(/spreadsheet|excel|octet-stream/i);
    const body = await res.body();
    expect(body.length).toBeGreaterThan(0);
  });

  // M11-19 Admin berhasil mengakses Audit Log dan menerima riwayat aktivitas sistem beserta pagination
  test('M11-19 Admin berhasil mengakses Audit Log dan menerima riwayat aktivitas sistem beserta pagination', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/audit-log`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body).toHaveProperty('pagination');
    expect(body.pagination).toHaveProperty('total');
    expect(body.pagination).toHaveProperty('current_page');
  });

  // M11-20 Seluruh role selain Admin ditolak mengakses Audit Log
  test('M11-20 Seluruh role selain Admin ditolak mengakses Audit Log', async ({ request }) => {
    const nonAdminTokens = [kpsToken, kiToken, kgToken, bidanMultiToken, kaderToken, nakesToken, giziToken];
    for (const token of nonAdminTokens) {
      const res = await request.get(`${API_HOST}/api/v1/audit-log`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(res.status()).toBe(403);
    }
  });

  // M11-21 Admin berhasil memfilter Audit Log dengan filter tanggal, causer_id, subject_type, event, dan keyword
  test('M11-21 Admin berhasil memfilter Audit Log dengan filter tanggal, causer_id, subject_type, event, dan keyword', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/audit-log?event=created`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });

  // M11-22 Sasaran Graduation Service otomatis meluluskan (soft-delete) Balita yang sudah 60 bulan pada awal bulan dan menutup kehamilan > 12 bulan
  test('M11-22 Sasaran Graduation Service otomatis meluluskan (soft-delete) Balita yang sudah 60 bulan pada awal bulan dan menutup kehamilan > 12 bulan', async () => {
    const out = artisan('sasaran:graduate').toString();
    expect(out).toContain('Sasaran graduation completed successfully.');
  });

  // M11-23 Filter opsional bulan dan tahun pada endpoint statistik sasaran dan kinerja Posyandu membatasi kalkulasi secara presisi
  test('M11-23 Filter opsional bulan dan tahun pada endpoint statistik sasaran dan kinerja Posyandu membatasi kalkulasi secara presisi', async ({ request }) => {
    const resSasaran = await request.get(`${API_HOST}/api/v1/dashboard/statistik-sasaran?bulan=6&tahun=2025`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(resSasaran.status()).toBe(200);
    const bodySasaran = await resSasaran.json();
    expect(bodySasaran.success).toBe(true);

    const resKinerja = await request.get(`${API_HOST}/api/v1/dashboard/kinerja-posyandu?bulan=6&tahun=2025`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(resKinerja.status()).toBe(200);
    const bodyKinerja = await resKinerja.json();
    expect(bodyKinerja.success).toBe(true);
    expect(bodyKinerja.data.periode.bulan).toBe(6);
    expect(bodyKinerja.data.periode.tahun).toBe(2025);
  });

  // M11-24 Ekspor e-PPGBM gagal jika parameter bulan atau tahun di luar rentang validasi
  test('M11-24 Ekspor e-PPGBM gagal jika parameter bulan atau tahun di luar rentang validasi', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/export/eppgbm/format-1-balita-identitas?posyandu_id=1&bulan=15`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(res.status()).toBe(422);
  });

  // M11-25 Audit Log mengembalikan data kosong yang valid jika filter pencarian tidak menemukan kecocokan aktivitas
  test('M11-25 Audit Log mengembalikan data kosong yang valid jika filter pencarian tidak menemukan kecocokan aktivitas', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/audit-log?keyword=KeywordTidakMungkinAda123XYZ999`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.length).toBe(0);
    expect(body.pagination.total).toBe(0);
  });

});
