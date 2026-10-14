import { test, expect } from '@playwright/test';
import { execSync } from 'child_process';

let adminToken: string;
let kaderUsername: string;
let bidanUsername: string;
let kpsUsername: string;
let nakesUsername: string;
let nakesBUsername: string;
let kiUsername: string;

let posyanduId: number;
let posyanduBId: number;
let jadwalPosyanduId: number;
let jadwalPosyanduBId: number;

let balitaNormalId: number;
let balitaCancelId: number;
let balitaBidanMeja4Id: number;
let balitaPosyanduBId: number;
let balitaSweepingId: number;
let balitaSweeping2Id: number;
let balitaSweeping3Id: number;

let kunjNormalId: number;
let kunjCancelId: number;
let kunjBidanMeja4Id: number;
let kunjPosyanduBId: number;
let kunjSweepingId: number;
let kunjSweeping2Id: number;
let kunjSweeping3Id: number;

const getToday = () => {
  const d = new Date();
  d.setHours(d.getHours() + 7); // Server is Asia/Jakarta (WIB)
  return d.toISOString().split('T')[0];
};

async function getToken(request: any, username: string) {
  const response = await request.post('http://api-posyandu-ilp.test/api/v1/auth/login', {
    data: { username, password: 'password123' }
  });
  if (!response.ok()) throw new Error(`Login failed for ${username}`);
  const body = await response.json();
  return body.data.access_token;
}

test.beforeAll(async ({ request }) => {
  adminToken = await getToken(request, 'admin');

  // Fetch users with roles
  let resBidan = await request.get(`http://api-posyandu-ilp.test/api/v1/master/user?role=bidan`, { headers: { Authorization: `Bearer ${adminToken}` } });
  bidanUsername = (await resBidan.json()).data.data[0].username;

  let resKader = await request.get(`http://api-posyandu-ilp.test/api/v1/master/user?role=kader`, { headers: { Authorization: `Bearer ${adminToken}` } });
  kaderUsername = (await resKader.json()).data.data[0].username;

  let resKps = await request.get(`http://api-posyandu-ilp.test/api/v1/master/user?role=kepala_puskesmas`, { headers: { Authorization: `Bearer ${adminToken}` } });
  kpsUsername = (await resKps.json()).data.data[0].username;

  let resKi = await request.get(`http://api-posyandu-ilp.test/api/v1/master/user?role=koordinator_imunisasi`, { headers: { Authorization: `Bearer ${adminToken}` } });
  kiUsername = (await resKi.json()).data.data[0].username;

  // Create dedicated Nakes A and Nakes B
  const ts = Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000).toString();
  let resNakesA = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `nks_ba_${ts}`, password: 'password123', nama_lengkap: 'Nakes Balita A', jenis_kelamin: 'P', role: 'nakes' }
  });
  const nakesA = (await resNakesA.json()).data;
  nakesUsername = nakesA.username;

  let resNakesB = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `nks_bb_${ts}`, password: 'password123', nama_lengkap: 'Nakes Balita B', jenis_kelamin: 'L', role: 'nakes' }
  });
  const nakesB = (await resNakesB.json()).data;
  nakesBUsername = nakesB.username;

  // Create Posyandu A and Posyandu B
  let res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu Balita A ${ts}`, alamat_lengkap: 'Alamat Balita A', nagari_id: 1 }
  });
  posyanduId = (await res.json()).data.id;

  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu Balita B ${ts}`, alamat_lengkap: 'Alamat Balita B', nagari_id: 1 }
  });
  posyanduBId = (await res.json()).data.id;

  // Bind Users to Posyandu
  const kader = (await resKader.json()).data.data[0];
  await request.put(`http://api-posyandu-ilp.test/api/v1/master/user/${kader.id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: kader.username, nama_lengkap: kader.nama_lengkap, jenis_kelamin: kader.jenis_kelamin, role: kader.role, posyandu_ids: [posyanduId] }
  });
  const bidan = (await resBidan.json()).data.data[0];
  await request.put(`http://api-posyandu-ilp.test/api/v1/master/user/${bidan.id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: bidan.username, nama_lengkap: bidan.nama_lengkap, jenis_kelamin: bidan.jenis_kelamin, role: bidan.role, posyandu_ids: [posyanduId, posyanduBId] }
  });
  await request.put(`http://api-posyandu-ilp.test/api/v1/master/user/${nakesA.id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: nakesA.username, nama_lengkap: nakesA.nama_lengkap, jenis_kelamin: nakesA.jenis_kelamin, role: nakesA.role, posyandu_ids: [posyanduId] }
  });
  await request.put(`http://api-posyandu-ilp.test/api/v1/master/user/${nakesB.id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: nakesB.username, nama_lengkap: nakesB.nama_lengkap, jenis_kelamin: nakesB.jenis_kelamin, role: nakesB.role, posyandu_ids: [posyanduBId] }
  });

  // Create Jadwal Posyandu A (approved, tapi belum dibuka/start)
  const kiToken = await getToken(request, kiUsername);
  res = await request.post('http://api-posyandu-ilp.test/api/v1/jadwal-posyandu', {
    headers: { Authorization: `Bearer ${kiToken}` },
    data: { posyandu_id: posyanduId, tanggal_sesi: getToday(), petugas: [nakesA.id] }
  });
  jadwalPosyanduId = (await res.json()).data.id;

  const kpsToken = await getToken(request, kpsUsername);
  await request.patch(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/${jadwalPosyanduId}/approve`, {
    headers: { Authorization: `Bearer ${kpsToken}` },
    data: { status_acc: 'disetujui' }
  });

  // Create Jadwal Posyandu B & approve & start
  res = await request.post('http://api-posyandu-ilp.test/api/v1/jadwal-posyandu', {
    headers: { Authorization: `Bearer ${kiToken}` },
    data: { posyandu_id: posyanduBId, tanggal_sesi: getToday(), petugas: [nakesB.id] }
  });
  jadwalPosyanduBId = (await res.json()).data.id;

  await request.patch(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/${jadwalPosyanduBId}/approve`, {
    headers: { Authorization: `Bearer ${kpsToken}` },
    data: { status_acc: 'disetujui' }
  });

  const bidanToken = await getToken(request, bidanUsername);
  await request.post(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/start`, {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: { posyandu_id: posyanduBId }
  });

  // Create Balitas
  const nikBase = '1301' + Math.floor(10000000 + Math.random() * 90000000).toString(); // 12 digits
  let balitaCounter = 0;
  const createBalita = async (targetPosId: number) => {
    balitaCounter++;
    const suffix = balitaCounter.toString().padStart(4, '0');
    const nik = `${nikBase}${suffix}`;
    let r = await request.post('http://api-posyandu-ilp.test/api/v1/sasaran/balita', {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: {
        nik,
        nama_anak: `Anak Balita ${suffix}`,
        tgl_lahir: '2023-01-01',
        jenis_kelamin: 'L',
        anak_ke: 1,
        usia_hamil: 38,
        punya_buku_kia: 1,
        kia_bayi_kecil: 0,
        imd: 1,
        nama_ortu: 'Ibu Balita',
        nik_ortu: '1301000000100000',
        alamat_lengkap: 'Jl. Balita Indah',
        nagari_id: 1,
        posyandu_id: targetPosId
      }
    });
    const b = await r.json();
    if (!r.ok()) console.error("Error createBalita:", b);
    return b.data.id;
  };

  balitaNormalId = await createBalita(posyanduId);
  balitaCancelId = await createBalita(posyanduId);
  balitaBidanMeja4Id = await createBalita(posyanduId);
  balitaSweepingId = await createBalita(posyanduId);
  balitaSweeping2Id = await createBalita(posyanduId);
  balitaSweeping3Id = await createBalita(posyanduId);
  balitaPosyanduBId = await createBalita(posyanduBId);

  // Buat kunjungan di Posyandu B langsung di antri_meja_4 via tinker untuk uji M7-33
  try {
    const tinkerCmd = `echo 'ID_RESULT:' . \\App\\Models\\KunjunganBalita::create(['balita_id' => ${balitaPosyanduBId}, 'jadwal_posyandu_id' => ${jadwalPosyanduBId}, 'tgl_kunjungan' => now(), 'status_pelayanan' => 'antri_meja_4', 'jenis_kunjungan' => 'posyandu', 'kader_pendaftaran_id' => ${kader.id}, 'kader_pengukur_id' => ${kader.id}, 'kader_pencatat_id' => ${kader.id}])->id;`;
    const out = execSync(`E:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe artisan tinker --execute="${tinkerCmd}"`, { cwd: 'e:\\laragon\\www\\api-posyandu-ilp' }).toString();
    const match = out.match(/ID_RESULT:(\d+)/);
    if (match) kunjPosyanduBId = parseInt(match[1]);
  } catch (e) {
    console.error("Error seeding Kunjungan Posyandu B:", e);
  }
});

test.describe.serial('Modul 7: Pelayanan Kunjungan Balita (Siklus Lengkap & Sweeping)', () => {

  // =========================================================================
  // 1. LANGKAH 1: PENDAFTARAN (CHECK-IN)
  // =========================================================================

  test('M7-03 Check-in Balita gagal jika sesi Posyandu belum dibuka oleh Bidan', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: balitaNormalId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Sesi Posyandu belum dibuka');
  });

  test('M7-01 Kader berhasil melakukan check-in Balita (Langkah 1) ke antrean Meja 2', async ({ request }) => {
    // Buka sesi terlebih dahulu oleh Bidan
    const bidanToken = await getToken(request, bidanUsername);
    let resStart = await request.post(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { posyandu_id: posyanduId }
    });
    expect(resStart.status()).toBe(200);

    // Kader check-in Balita Normal
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: balitaNormalId }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('Check-in berhasil');
    expect(body.data.status_pelayanan).toBe('antri_meja_2');
    expect(body.data.jenis_kunjungan).toBe('posyandu');
    kunjNormalId = body.data.id;
  });

  test('M7-02 Role selain Kader ditolak melakukan check-in Balita', async ({ request }) => {
    const bToken = await getToken(request, bidanUsername);
    let res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { id: balitaCancelId }
    });
    expect(res.status()).toBe(403);

    const nToken = await getToken(request, nakesUsername);
    res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { id: balitaCancelId }
    });
    expect(res.status()).toBe(403);
  });

  test('M7-04 Check-in Balita gagal jika sudah melakukan check-in pada sesi hari yang sama', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: balitaNormalId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('sudah melakukan check-in hari ini');
  });

  test('M7-05 Kader gagal check-in Balita dari Posyandu lain (Tenant scoping)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: balitaPosyanduBId }
    });
    expect([403, 404]).toContain(res.status());
  });

  test('M7-06 Check-in Balita gagal jika ID sasaran tidak valid atau kosong', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    let res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: 999999 }
    });
    expect(res.status()).toBe(422);

    res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  // =========================================================================
  // 2. PEMBATALAN CHECK-IN (MEJA 2)
  // =========================================================================

  test('M7-09 Role selain Kader ditolak membatalkan kunjungan Balita', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const resCheckIn = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: balitaCancelId }
    });
    expect(resCheckIn.status()).toBe(201);
    kunjCancelId = (await resCheckIn.json()).data.id;

    const bToken = await getToken(request, bidanUsername);
    let res = await request.delete(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjCancelId}`, {
      headers: { Authorization: `Bearer ${bToken}` }
    });
    expect(res.status()).toBe(403);
  });

  test('M7-07 Kader berhasil membatalkan check-in Balita yang masih di Meja 2', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjCancelId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('berhasil dibatalkan');
  });

  // =========================================================================
  // 3. READ-ONLY: SHOW DETAIL KUNJUNGAN
  // =========================================================================

  test('M7-10 Semua role terautentikasi dapat melihat detail kunjungan Balita', async ({ request }) => {
    const kpsToken = await getToken(request, kpsUsername);
    let res = await request.get(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(res.status()).toBe(200);
    let body = await res.json();
    expect(body.data.id).toBe(kunjNormalId);
    expect(body.data.balita).toBeDefined();

    res = await request.get(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res.status()).toBe(200);
  });

  // =========================================================================
  // 4. LANGKAH 2: PENIMBANGAN & PENGUKURAN (UKUR)
  // =========================================================================

  test('M7-12 Langkah 2 Balita gagal jika field wajib (berat/tinggi/cara_ukur) kosong', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5 } // tinggi & cara_ukur missing
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toBeDefined();
  });

  test('M7-13 Langkah 2 Balita gagal jika nilai berat di luar rentang valid (0.5 - 35 kg)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    let res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 0.2, tinggi: 75.0, cara_ukur: 'berdiri' } // < 0.5 kg
    });
    expect(res.status()).toBe(422);

    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 40.0, tinggi: 75.0, cara_ukur: 'berdiri' } // > 35 kg
    });
    expect(res.status()).toBe(422);
  });

  test('M7-31 Langkah 2 Balita validasi cara ukur hanya menerima enum berdiri atau terlentang', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5, tinggi: 75.0, cara_ukur: 'duduk' } // invalid enum
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors.cara_ukur).toBeDefined();
  });

  test('M7-32 Langkah 2 Balita validasi pitting_edema hanya menerima nilai 1 s.d. 4', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5, tinggi: 75.0, cara_ukur: 'berdiri', pitting_edema: 5 } // out of range
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors.pitting_edema).toBeDefined();
  });

  test('M7-14 Bidan ditolak mengisi Langkah 2 Balita saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5, tinggi: 75.0, cara_ukur: 'berdiri' }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 2 hanya boleh dilakukan oleh Kader');
  });

  test('M7-15 Role non-operasional (Kepala Puskesmas) ditolak mengisi Langkah 2 Balita', async ({ request }) => {
    const token = await getToken(request, kpsUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5, tinggi: 75.0, cara_ukur: 'berdiri' }
    });
    expect(res.status()).toBe(403);
  });

  test('M7-11 Kader berhasil mengisi Langkah 2 Balita (BB, TB, Cara Ukur, LiLA, LiKa)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        berat: 10.5,
        tinggi: 78.0,
        cara_ukur: 'berdiri',
        lila: 15.0,
        lingkar_kepala: 46.0,
        pitting_edema: 1
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status_pelayanan).toBe('antri_meja_3');
    expect(body.data.berat).toBe(10.5);
    expect(body.data.tinggi).toBe(78);
    expect(body.data.kader_pengukur_id).toBeDefined();

    // Check-in balita lainnya untuk pengujian meja lanjutan & sweeping
    const rBidan = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: balitaBidanMeja4Id }
    });
    kunjBidanMeja4Id = (await rBidan.json()).data.id;
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjBidanMeja4Id}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 9.8, tinggi: 74.0, cara_ukur: 'terlentang' }
    });

    const rSw1 = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: balitaSweepingId }
    });
    kunjSweepingId = (await rSw1.json()).data.id;

    const rSw2 = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: balitaSweeping2Id }
    });
    kunjSweeping2Id = (await rSw2.json()).data.id;

    const rSw3 = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: balitaSweeping3Id }
    });
    kunjSweeping3Id = (await rSw3.json()).data.id;
  });

  test('M7-08 Kader gagal membatalkan check-in Balita yang sudah melewati Langkah 2', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('pelayanan sudah berjalan');
  });

  // =========================================================================
  // 5. LANGKAH 3: PENCATATAN BUKU KIA / KMS (CATAT)
  // =========================================================================

  test('M7-16 Langkah 3 Balita gagal jika kunjungan masih antri_meja_2', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjSweepingId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 2');
  });

  test('M7-17 Bidan ditolak mengisi Langkah 3 Balita saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 3 hanya boleh dilakukan oleh Kader');
  });

  test('M7-18 Kader berhasil mengisi Langkah 3 Balita (Catat KIA, antri_meja_3 -> antri_meja_4)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status_pelayanan).toBe('antri_meja_4');
    expect(body.data.kader_pencatat_id).toBeDefined();

    // Lanjutkan juga kunjBidanMeja4Id ke antri_meja_4
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjBidanMeja4Id}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  });

  // =========================================================================
  // 6. LANGKAH 4: TINDAKAN MEDIS & IMUNISASI (TINDAKAN)
  // =========================================================================

  test('M7-19 Kader ditolak mengisi Langkah 4 Balita saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { vit_a: true, imunisasi: false, rujuk: false }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Bidan atau Tenaga Kesehatan');
  });

  test('M7-20 Langkah 4 Balita gagal jika kunjungan belum melewati Langkah 3', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjSweepingId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { vit_a: true, imunisasi: false, rujuk: false }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 3');
  });

  test('M7-33 Nakes tidak ditugaskan ditolak mengisi Langkah 4 Balita saat sesi live hari H', async ({ request }) => {
    expect(kunjPosyanduBId).toBeDefined();
    // Nakes A tidak ditugaskan di Posyandu B
    const token = await getToken(request, nakesUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjPosyanduBId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { vit_a: true, imunisasi: false, rujuk: false }
    });
    expect(res.status()).toBe(403);
  });

  test('M7-21 Bidan berhasil mengisi Langkah 4 Balita saat sesi live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjBidanMeja4Id}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        vit_a: true,
        imunisasi: true,
        detail_imunisasi: 'Polio 1',
        checklist_perkembangan_lengkap: true,
        obat_cacing: false,
        rujuk: false,
        catatan_kesehatan: 'Tumbuh kembang baik'
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('antri_meja_5');
    expect(body.data.nakes_tindakan_id).toBeDefined();
  });

  test('M7-22 Tenaga Kesehatan (Nakes) yang ditugaskan berhasil mengisi Langkah 4 Balita', async ({ request }) => {
    const token = await getToken(request, nakesUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        vit_a: false,
        imunisasi: false,
        checklist_perkembangan_lengkap: true,
        obat_cacing: true,
        rujuk: false
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('antri_meja_5');
    expect(body.data.nakes_tindakan_id).toBeDefined();
  });

  // =========================================================================
  // 7. LANGKAH 5: EDUKASI & PENYULUHAN (EDUKASI)
  // =========================================================================

  test('M7-23 Langkah 5 Balita gagal jika kunjungan belum melewati Langkah 4', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjSweepingId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { asi_eksklusif: true, edukasi: true }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 4');
  });

  test('M7-24 Bidan ditolak mengisi Langkah 5 Balita saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { asi_eksklusif: true, edukasi: true }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 5 hanya boleh dilakukan oleh Kader');
  });

  test('M7-25 Kader berhasil mengisi Langkah 5 Balita dan menuntaskan kunjungan (antri_meja_5 -> selesai)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        asi_eksklusif: true,
        mt_pangan_lokal: false,
        mpasi_mbs_prohe_sesuai: true,
        mbg: false,
        kelas_ibu_balita: true,
        edukasi: true
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status_pelayanan).toBe('selesai');
    expect(body.data.kader_penyuluh_id).toBeDefined();

    // Selesaikan juga kunjBidanMeja4Id
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjBidanMeja4Id}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { asi_eksklusif: true, edukasi: true }
    });
  });

  // =========================================================================
  // 8. REVISI HISTORIS (DATA LAMPAU / BUKAN HARI INI)
  // =========================================================================

  test('M7-26 Bidan berhasil merevisi data Langkah 2 kunjungan Balita historis', async ({ request }) => {
    // Ubah tanggal jadwal sesi menjadi kemarin agar tergolong historis
    try {
      execSync(`E:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe artisan tinker --execute="\\App\\Models\\JadwalPosyandu::find(${jadwalPosyanduId})->update(['tanggal_sesi' => now()->subDay()->toDateString()]);"`, { cwd: 'e:\\laragon\\www\\api-posyandu-ilp' });
    } catch (e) {
      console.error("Gagal update tanggal_sesi via tinker:", e);
    }

    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 11.0, tinggi: 79.0, cara_ukur: 'berdiri' }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.berat).toBe(11);
  });

  test('M7-27 Kader ditolak merevisi data kunjungan Balita historis (data terkunci)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 11.5, tinggi: 80.0, cara_ukur: 'berdiri' }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Hanya Bidan yang dapat merevisi riwayat lama');
  });

  // =========================================================================
  // 9. SWEEPING / KUNJUNGAN RUMAH
  // =========================================================================

  test('M7-28 Memulai Sweeping Balita gagal jika status kunjungan bukan mangkir', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    // kunjNormalId sudah berstatus 'selesai'
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('bukan mangkir');
  });

  test('M7-29 Seluruh role operasional (Bidan, Kader, Nakes) berhasil memulai Sweeping Balita mangkir', async ({ request }) => {
    // Tutup sesi secara paksa agar sisa kunjungan (kunjSweepingId, 2, 3) menjadi 'mangkir'
    const bToken = await getToken(request, bidanUsername);
    await request.post(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/close`, {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { posyandu_id: posyanduId, force: true }
    });

    // 1. Bidan memulai sweeping pada kunjSweepingId
    let res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjSweepingId}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${bToken}` }
    });
    expect(res.status()).toBe(200);
    let body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 2. Kader memulai sweeping pada kunjSweeping2Id
    const kToken = await getToken(request, kaderUsername);
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjSweeping2Id}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${kToken}` }
    });
    expect(res.status()).toBe(200);
    body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 3. Nakes memulai sweeping pada kunjSweeping3Id
    const nToken = await getToken(request, nakesUsername);
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjSweeping3Id}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${nToken}` }
    });
    expect(res.status()).toBe(200);
    body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');
  });

  test('M7-30 Saat mode Sweeping, aturan urutan meja dilonggarkan dan seluruh role operasional (Kader, Bidan, Nakes) dapat mengisi semua langkah', async ({ request }) => {
    const kToken = await getToken(request, kaderUsername);
    const bToken = await getToken(request, bidanUsername);
    const nToken = await getToken(request, nakesUsername);

    // Bidan mengisi Langkah 2 pada kunjSweeping2Id
    let res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjSweeping2Id}/ukur`, {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { berat: 10.0, tinggi: 76.0, cara_ukur: 'terlentang' }
    });
    expect(res.status()).toBe(200);

    // Kader langsung mengisi Langkah 4 (Tindakan) pada kunjSweepingId tanpa terhambat urutan
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjSweepingId}/tindakan`, {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { vit_a: true, imunisasi: false, rujuk: false }
    });
    expect(res.status()).toBe(200);

    // Nakes langsung mengisi Langkah 5 (Edukasi) pada kunjSweeping3Id
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjSweeping3Id}/edukasi`, {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { asi_eksklusif: true, edukasi: true }
    });
    expect(res.status()).toBe(200);
  });

  // =========================================================================
  // 10. DETAIL LENGKAP & RELASI
  // =========================================================================

  test('M7-34 Detail kunjungan Balita memuat relasi lengkap balita, jadwal, dan riwayat petugas per meja', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.get(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.balita).toBeDefined();
    expect(body.data.jadwal_posyandu).toBeDefined();
    expect(body.data.kader_pendaftaran).toBeDefined();
    expect(body.data.kader_pengukur).toBeDefined();
    expect(body.data.kader_pencatat).toBeDefined();
    expect(body.data.nakes_tindakan).toBeDefined();
    expect(body.data.kader_penyuluh).toBeDefined();
  });

});
