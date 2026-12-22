import { test, expect, type APIRequestContext } from '@playwright/test';
import { API_HOST, fixtureData, kodeFixture } from './helpers/e2e';

const TS = kodeFixture();
const USERNAME_BIDAN = `bidan_test_${TS}`;
const USERNAME_KADER = `kader_test_${TS}`;
const USERNAME_HAPUS = `user_hapus_${TS}`;

test.describe('Modul 2B: Master Data Manajemen Pengguna (API Testing)', () => {

  async function getToken(req: any, username: string, password = 'password123') {
    const response = await req.post(`${API_HOST}/api/v1/auth/login`, {
      data: { username, password }
    });
    if (!response.ok()) throw new Error(`Login failed for ${username}`);
    const body = await response.json();
    return body.data.access_token;
  }

  async function buatBidan(request: APIRequestContext, token: string) {
    const username = `bidan_fixture_${kodeFixture()}`;
    const { id } = await fixtureData(request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: 'Bidan Fixture',
        username,
        password: 'password123',
        role: 'bidan',
        jenis_kelamin: 'P',
        posyandu_ids: [1, 2],
      },
    }));
    return { id, username };
  }

  test('M2B-01 Admin, Koordinator Imunisasi (KI), dan Koordinator Gizi (KG) dapat melihat daftar User', async ({ request }) => {
    // 1. Cek Admin
    const tokenAdmin = await getToken(request, 'admin');
    const resAdmin = await request.get(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` }
    });
    expect(resAdmin.status()).toBe(200);

    // 2. Cek KI
    const tokenKI = await getToken(request, 'koord_imunisasi');
    const resKI = await request.get(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${tokenKI}` }
    });
    expect(resKI.status()).toBe(200);

    // 3. Cek KG
    const tokenKG = await getToken(request, 'koord_gizi');
    const resKG = await request.get(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${tokenKG}` }
    });
    expect(resKG.status()).toBe(200);
  });

  test('M2B-02 Role selain Admin, KI, dan KG ditolak melihat daftar User', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    const resBidan = await request.get(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${tokenBidan}` }
    });
    expect(resBidan.status()).toBe(403);

    const tokenKader = await getToken(request, 'kader_1_1');
    const resKader = await request.get(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${tokenKader}` }
    });
    expect(resKader.status()).toBe(403);
  });

  test('M2B-03 Filter pencarian user dan filter role mengembalikan hasil yang sesuai', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.get(`${API_HOST}/api/v1/master/user?role=kader&search=kader`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.data.length).toBeGreaterThan(0);
    expect(body.data.data.every((u: any) => u.role === 'kader')).toBe(true);
  });

  test('M2B-04 Admin dapat melihat detail profil satu User', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.get(`${API_HOST}/api/v1/master/user/1`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.id).toBe(1);
    expect(body.data.username).toBeDefined();
  });

  test('M2B-05 Role selain Admin ditolak melihat detail satu User', async ({ request }) => {
    const tokenKI = await getToken(request, 'koord_imunisasi');
    const res = await request.get(`${API_HOST}/api/v1/master/user/1`, {
      headers: { Authorization: `Bearer ${tokenKI}` }
    });
    expect(res.status()).toBe(403); // Detail hanya boleh Admin
  });

  test('M2B-06 Admin berhasil mendaftarkan user Bidan baru dengan multi-penugasan Posyandu', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: `Bidan Multi Posyandu ${TS}`,
        username: USERNAME_BIDAN,
        password: 'password123',
        role: 'bidan',
        jenis_kelamin: 'P',
        posyandu_ids: [1, 2] // Bidan boleh multi posyandu
      }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.data.posyandus.length).toBe(2);
  });

  test('M2B-07 Admin berhasil mendaftarkan user Kader baru dengan penugasan tepat 1 Posyandu', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: `Kader Single Posyandu ${TS}`,
        username: USERNAME_KADER,
        password: 'password123',
        role: 'kader',
        jenis_kelamin: 'P',
        posyandu_ids: [1] // Kader wajib tepat 1 posyandu
      }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.data.posyandus.length).toBe(1);
  });

  test('M2B-08 Pendaftaran Kader gagal jika ditugaskan ke lebih dari 1 Posyandu', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: `Kader Multi Ilegal ${TS}`,
        username: `kader_multi_${TS}`,
        password: 'password123',
        role: 'kader',
        jenis_kelamin: 'P',
        posyandu_ids: [1, 2] // Melebihi batas maksimal 1 posyandu
      }
    });
    expect(res.status()).toBe(422);
  });

  test('M2B-09 Pendaftaran Bidan atau Kader gagal jika posyandu_ids kosong', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: `Bidan Tanpa Posyandu ${TS}`,
        username: `bidan_empty_${TS}`,
        password: 'password123',
        role: 'bidan',
        jenis_kelamin: 'P',
        posyandu_ids: []
      }
    });
    expect(res.status()).toBe(422);
  });

  test('M2B-10 Pendaftaran user gagal jika username sudah digunakan oleh user lain', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const { username } = await buatBidan(request, token);
    const res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: 'Bidan Duplikat',
        username,
        password: 'password123',
        role: 'bidan',
        jenis_kelamin: 'P',
        posyandu_ids: [1]
      }
    });
    expect(res.status()).toBe(422);
    expect((await res.json()).errors).toHaveProperty('username');
  });

  test('M2B-11 Pendaftaran user gagal jika password kurang dari 6 karakter', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: 'User Pendek',
        username: `user_pendek_${TS}`,
        password: '123', // min:6
        role: 'nakes',
        jenis_kelamin: 'L'
      }
    });
    expect(res.status()).toBe(422);
  });

  test('M2B-12 Pendaftaran user gagal jika role yang dipilih tidak valid', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: 'User Ilegal',
        username: `user_ilegal_${TS}`,
        password: 'password123',
        role: 'super_hacker', // tidak ada di enum role
        jenis_kelamin: 'L'
      }
    });
    expect(res.status()).toBe(422);
  });

  test('M2B-13 Non-Admin ditolak mendaftarkan user baru', async ({ request }) => {
    const tokenKI = await getToken(request, 'koord_imunisasi');
    const res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${tokenKI}` },
      data: {
        nama_lengkap: 'User Bypass',
        username: `user_bypass_${TS}`,
        password: 'password123',
        role: 'nakes',
        jenis_kelamin: 'L'
      }
    });
    expect(res.status()).toBe(403);
  });

  test('M2B-14 Admin berhasil mengupdate data profil User', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const { id, username } = await buatBidan(request, token);
    const res = await request.put(`${API_HOST}/api/v1/master/user/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: `Bidan Terupdate ${TS}`,
        username,
        role: 'bidan',
        jenis_kelamin: 'P',
        posyandu_ids: [1]
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.nama_lengkap).toBe(`Bidan Terupdate ${TS}`);
  });

  test('M2B-15 Mengubah role user lokal menjadi role global otomatis mengosongkan relasi posyandu', async ({ request }) => {
    const token = await getToken(request, 'admin');
    // Ubah Bidan (lokal) menjadi Nakes / Admin (global)
    const { id, username } = await buatBidan(request, token);
    const res = await request.put(`${API_HOST}/api/v1/master/user/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: `Promosi Global ${TS}`,
        username,
        role: 'nakes', // Role global
        jenis_kelamin: 'P'
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.posyandus.length).toBe(0); // Posyandu terkosongkan otomatis
  });

  test('M2B-16 Non-Admin ditolak mengupdate data User', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    const { id, username } = await buatBidan(request, await getToken(request, 'admin'));
    const res = await request.put(`${API_HOST}/api/v1/master/user/${id}`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: {
        nama_lengkap: 'Bidan Ubah Ilegal',
        username,
        role: 'admin',
        jenis_kelamin: 'L'
      }
    });
    expect(res.status()).toBe(403);
  });

  test('M2B-17 Admin berhasil menghapus (soft delete) akun User', async ({ request }) => {
    const token = await getToken(request, 'admin');
    // Buat user khusus untuk dihapus
    const createRes = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nama_lengkap: 'User Target Hapus',
        username: USERNAME_HAPUS,
        password: 'password123',
        role: 'nakes',
        jenis_kelamin: 'L'
      }
    });
    const createBody = await createRes.json();
    const targetId = createBody.data.id;

    const res = await request.delete(`${API_HOST}/api/v1/master/user/${targetId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M2B-18 Admin ditolak menghapus akunnya sendiri yang sedang aktif (Self-Deletion Prevention)', async ({ request }) => {
    const token = await getToken(request, 'admin');
    
    // Ambil profile diri sendiri untuk mendapatkan admin ID
    const meRes = await request.get(`${API_HOST}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const meBody = await meRes.json();
    const currentAdminId = meBody.data.id;

    // Coba hapus akun sendiri
    const deleteRes = await request.delete(`${API_HOST}/api/v1/master/user/${currentAdminId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(deleteRes.status()).toBe(422); // Exception 422: "Anda tidak dapat menghapus akun Anda sendiri..."
  });

});
