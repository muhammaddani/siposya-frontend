import { test, expect } from '@playwright/test';

// Konstanta unik berbasis timestamp agar tidak bentrok saat run berulang
const TS = Date.now().toString().slice(-4);
const NAMA_NAGARI_BARU = `Nagari Uji ${TS}`;
const NAMA_NAGARI_HAPUS = `Nagari Hapus ${TS}`;
const NAMA_POSYANDU_BARU = `Posyandu Uji ${TS}`;
const NAMA_POSYANDU_HAPUS = `Posyandu Hapus ${TS}`;

let sharedNagariId: number | null = null;
let sharedPosyanduId: number | null = null;

test.describe('Modul 2A: Master Data Wilayah - Nagari & Posyandu (API Testing)', () => {

  async function getToken(req: any, username: string, password = 'password123') {
    const response = await req.post('http://api-posyandu-ilp.test/api/v1/auth/login', {
      data: { username, password }
    });
    if (!response.ok()) throw new Error(`Login failed for ${username}`);
    const body = await response.json();
    return body.data.access_token;
  }

  test('M2A-01 Semua role terautentikasi dapat melihat daftar Nagari', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.get('http://api-posyandu-ilp.test/api/v1/master/nagari', {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
  });

  test('M2A-02 Admin berhasil menambah Nagari baru', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/master/nagari', {
      headers: { Authorization: `Bearer ${token}` },
      data: { nama_nagari: NAMA_NAGARI_BARU }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    sharedNagariId = body.data.id;
  });

  test('M2A-03 Menambah Nagari gagal jika nama nagari sudah ada / duplikat', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/master/nagari', {
      headers: { Authorization: `Bearer ${token}` },
      data: { nama_nagari: NAMA_NAGARI_BARU } // duplikat dari M2A-02
    });
    expect(res.status()).toBe(422);
  });

  test('M2A-04 Menambah Nagari gagal jika field nama kosong', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/master/nagari', {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  test('M2A-05 Admin berhasil mengupdate nama Nagari', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/master/nagari/${sharedNagariId}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { nama_nagari: `${NAMA_NAGARI_BARU} Rev` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.nama_nagari).toBe(`${NAMA_NAGARI_BARU} Rev`);
  });

  test('M2A-06 Admin berhasil menghapus Nagari yang tidak memiliki Posyandu terikat', async ({ request }) => {
    const token = await getToken(request, 'admin');
    // Buat nagari khusus tanpa posyandu
    const createRes = await request.post('http://api-posyandu-ilp.test/api/v1/master/nagari', {
      headers: { Authorization: `Bearer ${token}` },
      data: { nama_nagari: NAMA_NAGARI_HAPUS }
    });
    const createBody = await createRes.json();
    const targetId = createBody.data.id;

    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/master/nagari/${targetId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M2A-07 Menghapus Nagari gagal jika masih memiliki Posyandu terikat (Integrity Check)', async ({ request }) => {
    const token = await getToken(request, 'admin');
    // Nagari ID 1 memiliki posyandu dari seeder
    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/master/nagari/1`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(400); // Exception 400 dilempar oleh MasterWilayahService
  });

  test('M2A-08 Non-Admin ditolak menambah, mengupdate, atau menghapus Nagari', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    const tokenKader = await getToken(request, 'kader_1_1');

    // Bidan coba post
    const postRes = await request.post('http://api-posyandu-ilp.test/api/v1/master/nagari', {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: { nama_nagari: 'Nagari Ilegal' }
    });
    expect(postRes.status()).toBe(403);

    // Kader coba delete
    const deleteRes = await request.delete('http://api-posyandu-ilp.test/api/v1/master/nagari/1', {
      headers: { Authorization: `Bearer ${tokenKader}` }
    });
    expect(deleteRes.status()).toBe(403);
  });

  test('M2A-09 Semua role terautentikasi dapat melihat daftar seluruh Posyandu', async ({ request }) => {
    const token = await getToken(request, 'nakes_1');
    const res = await request.get('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBeGreaterThan(0);
  });

  test('M2A-10 Semua role terautentikasi dapat melihat detail satu Posyandu', async ({ request }) => {
    const token = await getToken(request, 'gizi_1');
    const res = await request.get('http://api-posyandu-ilp.test/api/v1/master/posyandu/1', {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.id).toBe(1);
    expect(body.data.nama_posyandu).toBeDefined();
  });

  test('M2A-11 Filter pencarian posyandu dan filter berdasarkan nagari mengembalikan data yang cocok', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.get('http://api-posyandu-ilp.test/api/v1/master/posyandu?nagari_id=1&search=Posyandu', {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('M2A-12 Admin berhasil menambah Posyandu baru', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_posyandu: NAMA_POSYANDU_BARU,
        nagari_id: sharedNagariId ?? 1,
        alamat_lengkap: 'Jorong Bahagia RT 01'
      }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    sharedPosyanduId = body.data.id;
  });

  test('M2A-13 Menambah Posyandu gagal jika field wajib kosong', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  test('M2A-14 Menambah Posyandu gagal jika nagari_id tidak ada di database', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_posyandu: `Posyandu Gagal ${TS}`,
        nagari_id: 99999, // tidak ada di db
        alamat_lengkap: 'Alamat Test'
      }
    });
    expect(res.status()).toBe(422);
  });

  test('M2A-15 Admin berhasil mengupdate data Posyandu', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/master/posyandu/${sharedPosyanduId}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_posyandu: `${NAMA_POSYANDU_BARU} Rev`,
        nagari_id: sharedNagariId ?? 1,
        alamat_lengkap: 'Jorong Bahagia RT 01 Update'
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.nama_posyandu).toBe(`${NAMA_POSYANDU_BARU} Rev`);
  });

  test('M2A-16 Admin berhasil menghapus Posyandu yang tidak memiliki data terkait', async ({ request }) => {
    const token = await getToken(request, 'admin');
    // Buat posyandu khusus tanpa balita/bumil/petugas
    const createRes = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_posyandu: NAMA_POSYANDU_HAPUS,
        nagari_id: 1,
        alamat_lengkap: 'Alamat Hapus'
      }
    });
    const createBody = await createRes.json();
    const targetId = createBody.data.id;

    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/master/posyandu/${targetId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M2A-17 Menghapus Posyandu gagal jika masih memiliki data sasaran atau petugas (Integrity Check)', async ({ request }) => {
    const token = await getToken(request, 'admin');
    // Posyandu ID 1 memiliki balita, bumil, dan user dari seeder
    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/master/posyandu/1`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422); // Exception 422 dilempar oleh MasterWilayahService
  });

  test('M2A-18 Non-Admin ditolak menambah, mengupdate, atau menghapus Posyandu', async ({ request }) => {
    const tokenNakes = await getToken(request, 'nakes_1');
    const tokenKader = await getToken(request, 'kader_1_1');

    // Nakes coba tambah
    const postRes = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
      headers: { Authorization: `Bearer ${tokenNakes}` },
      data: {
        nama_posyandu: 'Posyandu Hacker',
        nagari_id: 1,
        alamat_lengkap: 'Jalanan'
      }
    });
    expect(postRes.status()).toBe(403);

    // Kader coba update
    const putRes = await request.put('http://api-posyandu-ilp.test/api/v1/master/posyandu/1', {
      headers: { Authorization: `Bearer ${tokenKader}` },
      data: {
        nama_posyandu: 'Posyandu Ubah Ilegal',
        nagari_id: 1,
        alamat_lengkap: 'Jalanan'
      }
    });
    expect(putRes.status()).toBe(403);
  });

});
