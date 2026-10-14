import { test, expect } from '@playwright/test';
import { API_HOST } from './helpers/e2e';

const BASE_URL = `${API_HOST}/api/v1`;
const TS = Date.now().toString().slice(-4);
const TEMP_USERNAME = `temp_auth_${TS}`;
const TEMP_PASSWORD = 'password123';
const NEW_PASSWORD = 'newpassword123';

let adminToken = '';
let tempUserId: number | null = null;

function apiHeaders(token?: string) {
  const h: Record<string, string> = {
    'Accept': 'application/json',
  };
  if (token) {
    h['Authorization'] = `Bearer ${token}`;
  }
  return h;
}

test.describe('Modul 1: Autentikasi & Profil (System & Blackbox Testing)', () => {

  test.beforeAll(async ({ request }) => {
    // 1. Ambil token Admin untuk membuat user uji coba khusus
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: 'admin', password: 'password123' }
    });
    expect(loginRes.status()).toBe(200);
    const loginData = await loginRes.json();
    adminToken = loginData.data.access_token;

    // 2. Buat user sementara agar pengujian ubah password & profil tidak mencemari akun bawaan sistem
    const createUserRes = await request.post(`${BASE_URL}/master/user`, {
      headers: apiHeaders(adminToken),
      data: {
        nama_lengkap: `User Uji Sesi ${TS}`,
        username: TEMP_USERNAME,
        password: TEMP_PASSWORD,
        role: 'kader',
        jenis_kelamin: 'P',
        posyandu_ids: [1]
      }
    });
    expect(createUserRes.status()).toBe(201);
    const createUserData = await createUserRes.json();
    tempUserId = createUserData.data.id;
  });

  test.afterAll(async ({ request }) => {
    // Bersihkan user sementara setelah seluruh rangkaian pengujian selesai
    if (tempUserId && adminToken) {
      await request.delete(`${BASE_URL}/master/user/${tempUserId}`, {
        headers: apiHeaders(adminToken)
      });
    }
  });

  // ==========================================
  // BAGIAN 1: AUTENTIKASI (LOGIN & AKSES)
  // ==========================================

  test('M1-01 Login berhasil dengan kredensial valid', async ({ request }) => {
    const res = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toBe('Login berhasil.');
    expect(body.data.access_token).toBeDefined();
    expect(body.data.token_type).toBe('Bearer');
    expect(body.data.user.username).toBe(TEMP_USERNAME);
  });

  test('M1-02 Login ditolak jika kata sandi salah', async ({ request }) => {
    const res = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: 'wrongpassword' }
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.message).toBe('Username atau password salah.');
  });

  test('M1-03 Login ditolak jika username tidak terdaftar', async ({ request }) => {
    const res = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: `user_fiktif_${TS}_tidak_ada`, password: 'password123' }
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.message).toBe('Username atau password salah.');
  });

  test('M1-04 Login ditolak jika field kosong / format data tidak valid', async ({ request }) => {
    const res = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: {}
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.errors).toHaveProperty('username');
    expect(body.errors).toHaveProperty('password');
  });

  test('M1-05 Redireksi cerdas rute default pasca login sesuai Role (UI)', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#username').fill('kader_1_1');
    await page.locator('#password').fill('password123');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page).toHaveURL(/.*\/kunjungan/, { timeout: 15000 });
  });

  test('M1-06 Pengguna yang sudah login otomatis dialihkan jika mengakses /login (UI Guard)', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#username').fill('kader_1_1');
    await page.locator('#password').fill('password123');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page).toHaveURL(/.*\/kunjungan/, { timeout: 15000 });

    // Sistem harus otomatis redirect menjauh dari /login ke default path (/kunjungan)
    await page.goto('/login');
    await expect(page).toHaveURL(/.*\/kunjungan/, { timeout: 15000 });
  });

  // ==========================================
  // BAGIAN 2: PROFIL PENGGUNA (/auth/me & UPDATE)
  // ==========================================

  test('M1-07 Cek profil (Me) berhasil mengembalikan data lengkap pengguna', async ({ request }) => {
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const { access_token } = (await loginRes.json()).data;

    const res = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(access_token)
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.id).toBe(tempUserId);
    expect(body.data.username).toBe(TEMP_USERNAME);
    expect(body.data.role).toBe('kader');
    expect(Array.isArray(body.data.posyandus)).toBe(true);
  });

  test('M1-08 Perbedaan muatan relasi wilayah pada profil berdasarkan lingkup peran (Role Context)', async ({ request }) => {
    // 1. Role Lokal (Bidan Wilayah): Memiliki daftar posyandu yang diampu beserta relasi nagari
    const bidanLogin = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: 'bidan_1', password: 'password123' }
    });
    const bidanToken = (await bidanLogin.json()).data.access_token;
    const bidanMe = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(bidanToken)
    });
    const bidanData = (await bidanMe.json()).data;
    expect(bidanData.posyandus.length).toBeGreaterThan(0);
    expect(bidanData.posyandus[0]).toHaveProperty('nagari');

    // 2. Role Global (Admin): posyandus kosong karena tidak terikat posyandu lokal
    const adminMe = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(adminToken)
    });
    const adminData = (await adminMe.json()).data;
    expect(adminData.posyandus.length).toBe(0);
  });

  test('M1-09 Akses endpoint terproteksi tanpa token ditolak (401)', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders()
    });
    expect(res.status()).toBe(401);
  });

  test('M1-10 Akses dengan token invalid atau kedaluwarsa ditolak (401)', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders('invalid_dummy_token_123456789')
    });
    expect(res.status()).toBe(401);
  });

  test('M1-11 Update profil pengguna sendiri berhasil dengan atribut lengkap', async ({ request }) => {
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const { access_token } = (await loginRes.json()).data;

    const res = await request.put(`${BASE_URL}/auth/profile`, {
      headers: apiHeaders(access_token),
      data: {
        nama_lengkap: `Nama Diperbarui ${TS}`,
        username: TEMP_USERNAME,
        nip: '199501012020012001',
        jenis_kelamin: 'P',
        no_hp: '081299998888',
        alamat_lengkap: 'Jl. Uji Coba Modul 1 No. 45'
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.nama_lengkap).toBe(`Nama Diperbarui ${TS}`);
    expect(body.data.no_hp).toBe('081299998888');
    expect(body.data.alamat_lengkap).toBe('Jl. Uji Coba Modul 1 No. 45');
  });

  test('M1-12 Update profil gagal jika field wajib kosong', async ({ request }) => {
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const { access_token } = (await loginRes.json()).data;

    const res = await request.put(`${BASE_URL}/auth/profile`, {
      headers: apiHeaders(access_token),
      data: {
        nama_lengkap: '',
        username: ''
      }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toHaveProperty('nama_lengkap');
    expect(body.errors).toHaveProperty('username');
  });

  test('M1-13 Update profil gagal jika username baru sudah digunakan user lain (Unique Check)', async ({ request }) => {
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const { access_token } = (await loginRes.json()).data;

    // Mencoba mengubah username menjadi 'admin' (yang sudah dipakai)
    const res = await request.put(`${BASE_URL}/auth/profile`, {
      headers: apiHeaders(access_token),
      data: {
        nama_lengkap: 'Nama Uji Coba',
        username: 'admin'
      }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toHaveProperty('username');
  });

  test('M1-14 Update profil gagal jika nilai jenis_kelamin tidak valid', async ({ request }) => {
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const { access_token } = (await loginRes.json()).data;

    const res = await request.put(`${BASE_URL}/auth/profile`, {
      headers: apiHeaders(access_token),
      data: {
        nama_lengkap: 'Nama Uji Coba',
        username: TEMP_USERNAME,
        jenis_kelamin: 'X' // Hanya boleh L atau P
      }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toHaveProperty('jenis_kelamin');
  });

  // ==========================================
  // BAGIAN 3: KEAMANAN KATA SANDI & SESI (PASSWORD & LOGOUT)
  // ==========================================

  test('M1-15 Ubah kata sandi berhasil dengan verifikasi kata sandi saat ini', async ({ request }) => {
    // 1. Dapatkan token aktif
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const { access_token } = (await loginRes.json()).data;

    // 2. Ubah kata sandi
    const res = await request.put(`${BASE_URL}/auth/password`, {
      headers: apiHeaders(access_token),
      data: {
        current_password: TEMP_PASSWORD,
        new_password: NEW_PASSWORD,
        new_password_confirmation: NEW_PASSWORD
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toBe('Password berhasil diubah.');

    // 3. Verifikasi: login dengan password lama gagal
    const oldLogin = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    expect(oldLogin.status()).toBe(401);

    // 4. Verifikasi: login dengan password baru sukses
    const newLogin = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: NEW_PASSWORD }
    });
    expect(newLogin.status()).toBe(200);
  });

  test('M1-16 Ubah kata sandi gagal jika kata sandi saat ini salah', async ({ request }) => {
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: NEW_PASSWORD }
    });
    const { access_token } = (await loginRes.json()).data;

    const res = await request.put(`${BASE_URL}/auth/password`, {
      headers: apiHeaders(access_token),
      data: {
        current_password: 'katasandiyangsalah123',
        new_password: 'passwordlain123',
        new_password_confirmation: 'passwordlain123'
      }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toBe('Password lama salah.');
  });

  test('M1-17 Ubah kata sandi gagal jika konfirmasi kata sandi tidak cocok', async ({ request }) => {
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: NEW_PASSWORD }
    });
    const { access_token } = (await loginRes.json()).data;

    const res = await request.put(`${BASE_URL}/auth/password`, {
      headers: apiHeaders(access_token),
      data: {
        current_password: NEW_PASSWORD,
        new_password: 'passwordvalid123',
        new_password_confirmation: 'konfirmasiberbeda123'
      }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toHaveProperty('new_password');
  });

  test('M1-18 Ubah kata sandi gagal jika kata sandi baru kurang dari 6 karakter', async ({ request }) => {
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: NEW_PASSWORD }
    });
    const { access_token } = (await loginRes.json()).data;

    const res = await request.put(`${BASE_URL}/auth/password`, {
      headers: apiHeaders(access_token),
      data: {
        current_password: NEW_PASSWORD,
        new_password: '12345',
        new_password_confirmation: '12345'
      }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toHaveProperty('new_password');
  });

  test('M1-19 Ubah kata sandi otomatis mencabut sesi di perangkat lain (Security Isolation / Token Kebal Bugfix)', async ({ request }) => {
    // 1. Buat 2 sesi login (Perangkat A dan Perangkat B)
    const loginA = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: NEW_PASSWORD }
    });
    const tokenA = (await loginA.json()).data.access_token;

    const loginB = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: NEW_PASSWORD }
    });
    const tokenB = (await loginB.json()).data.access_token;

    // Pastikan kedua token awalnya valid
    const checkBeforeA = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(tokenA)
    });
    const checkBeforeB = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(tokenB)
    });
    expect(checkBeforeA.status()).toBe(200);
    expect(checkBeforeB.status()).toBe(200);

    // 2. Ubah password menggunakan Sesi A (kembalikan ke TEMP_PASSWORD)
    const changeRes = await request.put(`${BASE_URL}/auth/password`, {
      headers: apiHeaders(tokenA),
      data: {
        current_password: NEW_PASSWORD,
        new_password: TEMP_PASSWORD,
        new_password_confirmation: TEMP_PASSWORD
      }
    });
    expect(changeRes.status()).toBe(200);

    // 3. Verifikasi: Token A tetap hidup (karena token saat ini tidak dihancurkan)
    const checkAfterA = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(tokenA)
    });
    expect(checkAfterA.status()).toBe(200);

    // 4. Verifikasi: Token B langsung DITOLAK (401) karena telah dicabut oleh proteksi keamanan sesi ganda
    const checkAfterB = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(tokenB)
    });
    expect(checkAfterB.status()).toBe(401);
  });

  test('M1-20 Logout sesi aktif berhasil menghancurkan token saat ini', async ({ request }) => {
    // 1. Login untuk mendapatkan sesi aktif baru
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const token = (await loginRes.json()).data.access_token;

    // 2. Logout sesi ini
    const logoutRes = await request.post(`${BASE_URL}/auth/logout`, {
      headers: apiHeaders(token)
    });
    expect(logoutRes.status()).toBe(200);
    const body = await logoutRes.json();
    expect(body.success).toBe(true);
    expect(body.message).toBe('Logout berhasil.');

    // 3. Verifikasi: Token ini kini sudah tidak dapat digunakan lagi (401)
    const checkRes = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(token)
    });
    expect(checkRes.status()).toBe(401);
  });

  test('M1-21 Logout mendukung pencatatan alasan keluar sistem (idle_timeout vs manual)', async ({ request }) => {
    // Login ulang untuk mendapatkan token baru
    const loginRes = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const token = (await loginRes.json()).data.access_token;

    // Logout dengan reason 'idle_timeout'
    const logoutRes = await request.post(`${BASE_URL}/auth/logout`, {
      headers: apiHeaders(token),
      data: { reason: 'idle_timeout' }
    });
    expect(logoutRes.status()).toBe(200);
    const body = await logoutRes.json();
    expect(body.success).toBe(true);
  });

  test('M1-22 Logout seluruh perangkat (Logout All) menghancurkan seluruh token aktif pengguna', async ({ request }) => {
    // 1. Buat 2 sesi baru
    const login1 = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const token1 = (await login1.json()).data.access_token;

    const login2 = await request.post(`${BASE_URL}/auth/login`, {
      headers: apiHeaders(),
      data: { username: TEMP_USERNAME, password: TEMP_PASSWORD }
    });
    const token2 = (await login2.json()).data.access_token;

    // 2. Lakukan logout-all dari sesi token1
    const logoutAllRes = await request.post(`${BASE_URL}/auth/logout-all`, {
      headers: apiHeaders(token1)
    });
    expect(logoutAllRes.status()).toBe(200);
    const body = await logoutAllRes.json();
    expect(body.message).toBe('Berhasil keluar dari semua perangkat.');

    // 3. Verifikasi: Baik token1 maupun token2 sekarang telah hangus (401)
    const check1 = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(token1)
    });
    const check2 = await request.get(`${BASE_URL}/auth/me`, {
      headers: apiHeaders(token2)
    });
    expect(check1.status()).toBe(401);
    expect(check2.status()).toBe(401);
  });

  test('M1-23 Route Guard di frontend memblokir akses rute yang bukan haknya dan mengalihkan ke halaman yang diizinkan (UI Guard)', async ({ page }) => {
    // Login sebagai Kader
    await page.goto('/login');
    await page.locator('#username').fill('kader_1_1');
    await page.locator('#password').fill('password123');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page).toHaveURL(/.*\/kunjungan/, { timeout: 15000 });

    // Mencoba mengakses rute khusus Admin (/admin/users)
    await page.goto('/admin/users');

    // ProtectedRoute mendeteksi role kader tidak berhak mengakses /admin/* dan mengalihkan kembali ke /kunjungan
    await expect(page).toHaveURL(/.*\/kunjungan/, { timeout: 15000 });
    await expect(page.locator('h1')).not.toContainText('Manajemen Pengguna');
  });

});
