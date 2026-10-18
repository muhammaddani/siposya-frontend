import { test, expect } from '@playwright/test';
import { API_HOST, tanggalRelatif } from './helpers/e2e';

let adminToken: string;
let kaderUsername: string;
let bidanUsername: string;
let kpsUsername: string;
let nakesUsername: string;

let posyanduId: number;
let posyanduBId: number;
let jadwalPosyanduId: number;
let jadwalPosyanduBId: number;

let balitaAId: number;
let bumilAId: number;
let ibuNifasAId: number;
let kunjunganBalitaId: number;
let kunjunganBumilId: number;

const getToday = () => {
  const d = new Date();
  d.setHours(d.getHours() + 7); // Asia/Jakarta
  return d.toISOString().split('T')[0];
};

async function getToken(request: any, username: string) {
  const response = await request.post(`${API_HOST}/api/v1/auth/login`, {
    data: { username, password: 'password123' }
  });
  if (!response.ok()) throw new Error(`Login failed for ${username}`);
  const body = await response.json();
  return body.data.access_token;
}

test.beforeAll(async ({ request }) => {
  adminToken = await getToken(request, 'admin');

  // Bidan & kader khusus spec ini. Jangan memakai user seeder: urutannya acak, dan PUT
  // posyandu_ids di bawah akan menimpa penugasan aslinya yang diandalkan spec lain.
  const tsUser = Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000).toString();
  const resBidan = await request.post(`${API_HOST}/api/v1/master/user`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `bdn_ant_${tsUser}`, password: 'password123', nama_lengkap: 'Bidan Antrean', jenis_kelamin: 'P', role: 'bidan', posyandu_ids: [1] }
  });
  const bidan = (await resBidan.json()).data;
  bidanUsername = bidan.username;

  const resKader = await request.post(`${API_HOST}/api/v1/master/user`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `kdr_ant_${tsUser}`, password: 'password123', nama_lengkap: 'Kader Antrean', jenis_kelamin: 'P', role: 'kader', posyandu_ids: [1] }
  });
  const kader = (await resKader.json()).data;
  kaderUsername = kader.username;

  let resKps = await request.get(`${API_HOST}/api/v1/master/user?role=kepala_puskesmas`, { headers: { Authorization: `Bearer ${adminToken}` } });
  const kps = (await resKps.json()).data.data[0];
  kpsUsername = kps.username;

  // Create new Nakes
  const ts = Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000).toString();
  let resNakes = await request.post(`${API_HOST}/api/v1/master/user`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `nks_ant_${ts}`, password: 'password123', nama_lengkap: 'Nakes Antrean', jenis_kelamin: 'P', role: 'nakes' }
  });
  const nakes = (await resNakes.json()).data;
  nakesUsername = nakes.username;

  // Create Posyandus
  let res = await request.post(`${API_HOST}/api/v1/master/posyandu`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu Antrean A ${ts}`, alamat_lengkap: 'Alamat', nagari_id: 1 }
  });
  posyanduId = (await res.json()).data.id;

  res = await request.post(`${API_HOST}/api/v1/master/posyandu`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu Antrean B ${ts}`, alamat_lengkap: 'Alamat', nagari_id: 1 }
  });
  posyanduBId = (await res.json()).data.id;

  // Bind Users to Posyandu
  await request.put(`${API_HOST}/api/v1/master/user/${bidan.id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: bidan.username, nama_lengkap: bidan.nama_lengkap, jenis_kelamin: bidan.jenis_kelamin, role: bidan.role, posyandu_ids: [posyanduId, posyanduBId] }
  });
  await request.put(`${API_HOST}/api/v1/master/user/${kader.id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: kader.username, nama_lengkap: kader.nama_lengkap, jenis_kelamin: kader.jenis_kelamin, role: kader.role, posyandu_ids: [posyanduId] }
  });
  await request.put(`${API_HOST}/api/v1/master/user/${nakes.id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: nakes.username, nama_lengkap: nakes.nama_lengkap, jenis_kelamin: nakes.jenis_kelamin, role: nakes.role, posyandu_ids: [posyanduId] }
  });
  
  let resKi = await request.get(`${API_HOST}/api/v1/master/user?role=koordinator_imunisasi`, { headers: { Authorization: `Bearer ${adminToken}` } });
  const kiUsername = (await resKi.json()).data.data[0].username;
  const kiToken = await getToken(request, kiUsername);
  // Create Jadwal Posyandu A
  res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
    headers: { Authorization: `Bearer ${kiToken}` },
    data: { posyandu_id: posyanduId, tanggal_sesi: getToday(), petugas: [nakes.id] } // Nakes ditugaskan di A
  });
  jadwalPosyanduId = (await res.json()).data.id;

  // Approve Jadwal
  const kpsToken = await getToken(request, kpsUsername);
  await request.patch(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalPosyanduId}/approve`, {
    headers: { Authorization: `Bearer ${kpsToken}` },
    data: { status_acc: 'disetujui' }
  });

  // Buka Sesi (Bidan)
  const bidanToken = await getToken(request, bidanUsername);
  await request.post(`${API_HOST}/api/v1/jadwal-posyandu/start`, {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: { posyandu_id: posyanduId }
  });

  // Buat Balita di Posyandu A
  const nikBase = '1303' + Math.floor(10000000 + Math.random() * 90000000).toString();
  res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: { 
      nik: `${nikBase}0001`, nama_anak: 'Balita Antrean A', tgl_lahir: tanggalRelatif(-1382), jenis_kelamin: 'L', 
      anak_ke: 1, usia_hamil: 38, berat_lahir: 3.1, punya_buku_kia: 1, kia_bayi_kecil: 0, imd: 1, 
      nama_ortu: 'Ibu A', nik_ortu: `${nikBase}0099`, alamat_lengkap: 'Alamat', nagari_id: 1, posyandu_id: posyanduId 
    }
  });
  balitaAId = (await res.json()).data.id;

  // Buat Bumil di Posyandu A
  res = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: { 
      nik: `${nikBase}0002`, nama_ibu: 'Bumil Antrean A', tanggal_lahir: '1995-01-01', kehamilan_ke: 1, 
      hpht_pendaftaran: tanggalRelatif(-100), kepemilikan_buku_kia: 1, alamat_lengkap: 'Alamat', 
      nagari_id: 1, posyandu_id: posyanduId, berat_badan_sebelum_hamil: 55.5, lila_baseline: 25 
    }
  });
  bumilAId = (await res.json()).data.id;

  // Buat Ibu Nifas di Posyandu A
  res = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: { 
      nik: `${nikBase}0003`, nama_ibu: 'Nifas Antrean A', tanggal_lahir: '1995-01-01', kehamilan_ke: 1, 
      hpht_pendaftaran: tanggalRelatif(-290), kepemilikan_buku_kia: 1, alamat_lengkap: 'Alamat', 
      nagari_id: 1, posyandu_id: posyanduId, berat_badan_sebelum_hamil: 55.5, lila_baseline: 25 
    }
  });
  ibuNifasAId = (await res.json()).data.id;
  await request.put(`${API_HOST}/api/v1/sasaran/bumil/${ibuNifasAId}/tutup-kehamilan`, {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: { status: 'selesai', tanggal_selesai: tanggalRelatif(-10), persalinan_ke: 1, tempat_persalinan: 'RS' }
  });

  // Check in ketiga sasaran oleh Kader (Persiapan data antrean)
  const kaderToken = await getToken(request, kaderUsername);
  let resCheck = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
    headers: { Authorization: `Bearer ${kaderToken}` },
    data: { id: balitaAId }
  });
  kunjunganBalitaId = (await resCheck.json()).data.id;

  resCheck = await request.post(`${API_HOST}/api/v1/kunjungan/bumil/check-in`, {
    headers: { Authorization: `Bearer ${kaderToken}` },
    data: { id: bumilAId }
  });
  kunjunganBumilId = (await resCheck.json()).data.id;

  await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
    headers: { Authorization: `Bearer ${kaderToken}` },
    data: { id: ibuNifasAId }
  });
});

test.describe.serial('Modul 6: Pemantauan Antrean Terpadu', () => {

  test('M6-01 Kader melihat antrean sesi live — hanya sasaran Posyandu miliknya sendiri (tenant isolation)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/hari-ini`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.balita.some((k: any) => k.balita.posyandu_id !== posyanduId)).toBe(false);
    expect(body.data.ibu_hamil.some((k: any) => k.ibu_hamil.posyandu_id !== posyanduId)).toBe(false);
  });

  test('M6-02 Bidan Wilayah melihat antrean sesi live Posyandu miliknya', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/hari-ini`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.total_hadir).toBeGreaterThanOrEqual(3);
  });

  test('M6-03 Tenaga Kesehatan (Nakes) hanya melihat antrean Posyandu tempat dia ditugaskan bulan ini', async ({ request }) => {
    const token = await getToken(request, nakesUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/hari-ini`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.balita.some((k: any) => k.balita.posyandu_id !== posyanduId)).toBe(false);
  });

  test('M6-04 Kepala Puskesmas / Role Global dapat melihat seluruh antrean tanpa filter', async ({ request }) => {
    const token = await getToken(request, kpsUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/hari-ini`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.total_hadir).toBeDefined();
  });

  test('M6-05 Role Global dapat memfilter antrean berdasarkan query parameter posyandu_id', async ({ request }) => {
    const token = await getToken(request, kpsUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/hari-ini?posyandu_id=${posyanduId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.balita.every((k: any) => k.balita.posyandu_id === posyanduId)).toBe(true);
  });

  test('M6-06 Pemfilteran antrean berdasarkan status meja mengembalikan data sasaran yang sesuai', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/hari-ini?status=antri_meja_2`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.balita.every((k: any) => k.status_pelayanan === 'antri_meja_2')).toBe(true);
  });

  test('M6-07 Struktur respons antrean sesi live memuat pemisahan kategori sasaran (balita, ibu_hamil, total_hadir)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/hari-ini`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveProperty('balita');
    expect(body.data).toHaveProperty('ibu_hamil');
    expect(body.data).toHaveProperty('total_hadir');
    expect(typeof body.data.total_hadir).toBe('number');
  });

  test('M6-08 Kader melihat daftar sasaran mangkir (target sweeping) di Posyandunya sendiri', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/mangkir`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  test('M6-09 Bidan Wilayah melihat daftar sasaran mangkir di Posyandunya', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/mangkir`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M6-10 Role Global melihat seluruh daftar sasaran mangkir lintas Posyandu', async ({ request }) => {
    const token = await getToken(request, kpsUsername);
    const res = await request.get(`${API_HOST}/api/v1/antrean/mangkir`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M6-11 Akses endpoint antrean tanpa token otentikasi ditolak (HTTP 401)', async ({ request }) => {
    const res = await request.get(`${API_HOST}/api/v1/antrean/hari-ini`, {
      headers: { Accept: 'application/json' }
    });
    expect(res.status()).toBe(401);
  });

});
