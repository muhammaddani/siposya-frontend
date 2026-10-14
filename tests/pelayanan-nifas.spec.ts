import { test, expect } from '@playwright/test';
import { execSync } from 'child_process';

let adminToken: string;
let kaderUsername: string;
let bidanUsername: string;
let kpsUsername: string;
let nakesUsername: string;
let kiUsername: string;

let posyanduId: number;
let posyanduBId: number;
let jadwalPosyanduId: number;

let ibuNifasNormalId: number;
let ibuNifasCancelId: number;
let ibuNifasBidanMeja4Id: number;
let ibuBelumSalinId: number;
let ibuNifasPosyanduBId: number;
let ibuSweepingId: number;
let ibuSweeping2Id: number;
let ibuSweeping3Id: number;

let kunjNormalId: number;
let kunjCancelId: number;
let kunjBidanMeja4Id: number;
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

  // Create dedicated Nakes
  const ts = Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000).toString();
  let resNakes = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `nks_nf_${ts}`, password: 'password123', nama_lengkap: 'Nakes Nifas', jenis_kelamin: 'P', role: 'nakes' }
  });
  const nakes = (await resNakes.json()).data;
  nakesUsername = nakes.username;

  // Create Posyandu A and Posyandu B
  let res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu Nifas A ${ts}`, alamat_lengkap: 'Alamat Nifas A', nagari_id: 1 }
  });
  posyanduId = (await res.json()).data.id;

  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu Nifas B ${ts}`, alamat_lengkap: 'Alamat Nifas B', nagari_id: 1 }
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
  await request.put(`http://api-posyandu-ilp.test/api/v1/master/user/${nakes.id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: nakes.username, nama_lengkap: nakes.nama_lengkap, jenis_kelamin: nakes.jenis_kelamin, role: nakes.role, posyandu_ids: [posyanduId] }
  });

  // Create Jadwal Posyandu A (approved, tapi belum dibuka/start)
  const kiToken = await getToken(request, kiUsername);
  res = await request.post('http://api-posyandu-ilp.test/api/v1/jadwal-posyandu', {
    headers: { Authorization: `Bearer ${kiToken}` },
    data: { posyandu_id: posyanduId, tanggal_sesi: getToday(), petugas: [nakes.id] }
  });
  jadwalPosyanduId = (await res.json()).data.id;

  // Approve Jadwal
  const kpsToken = await getToken(request, kpsUsername);
  await request.patch(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/${jadwalPosyanduId}/approve`, {
    headers: { Authorization: `Bearer ${kpsToken}` },
    data: { status_acc: 'disetujui' }
  });

  // Create Ibu Hamil & Selesaikan Kehamilan (Ibu Nifas)
  const bidanToken = await getToken(request, bidanUsername);
  const nikBase = '1303' + Math.floor(10000000 + Math.random() * 90000000).toString(); // 12 digits
  let nifasCounter = 0;

  const createIbu = async (targetPosId: number, tutupKehamilan = true) => {
    nifasCounter++;
    const suffix = nifasCounter.toString().padStart(4, '0');
    const nik = `${nikBase}${suffix}`;
    let r = await request.post('http://api-posyandu-ilp.test/api/v1/sasaran/bumil', {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: {
        nik,
        no_kk: '1303000000000001',
        nama_ibu: `Ny. Nifas ${suffix}`,
        tanggal_lahir: '1996-03-20',
        kehamilan_ke: 1,
        jarak_tahun: 0,
        jarak_bulan: 0,
        berat_badan_sebelum_hamil: 52.0,
        tinggi_badan: 156.0,
        lila_baseline: 26.0,
        hpht_pendaftaran: '2026-01-01',
        kepemilikan_buku_kia: 1,
        nama_suami: 'Tn. Nifas',
        alamat_lengkap: 'Jl. Merpati',
        nagari_id: 1,
        posyandu_id: targetPosId
      }
    });
    const b = await r.json();
    if (!r.ok()) console.error("Error createIbu:", b);
    const ibuId = b.data.id;

    if (tutupKehamilan) {
      await request.put(`http://api-posyandu-ilp.test/api/v1/sasaran/bumil/${ibuId}/tutup-kehamilan`, {
        headers: { Authorization: `Bearer ${bidanToken}` },
        data: { status: 'selesai', tanggal_selesai: getToday(), persalinan_ke: 1, tempat_persalinan: 'Puskesmas' }
      });
    }

    return ibuId;
  };

  ibuNifasNormalId = await createIbu(posyanduId, true);
  ibuNifasCancelId = await createIbu(posyanduId, true);
  ibuNifasBidanMeja4Id = await createIbu(posyanduId, true);
  ibuSweepingId = await createIbu(posyanduId, true);
  ibuSweeping2Id = await createIbu(posyanduId, true);
  ibuSweeping3Id = await createIbu(posyanduId, true);

  // Ibu tanpa catatan persalinan (kehamilan belum ditutup)
  ibuBelumSalinId = await createIbu(posyanduId, false);

  // Ibu di Posyandu B
  ibuNifasPosyanduBId = await createIbu(posyanduBId, true);
});

test.describe.serial('Modul 9: Pelayanan Kunjungan Nifas (Siklus Lengkap & Sweeping)', () => {

  // =========================================================================
  // 1. LANGKAH 1: PENDAFTARAN (CHECK-IN)
  // =========================================================================

  test('M9-03 Check-in Nifas gagal jika sesi Posyandu belum dibuka oleh Bidan', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuNifasNormalId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toMatch(/belum dibuka|sedang aktif/i);
  });

  test('M9-01 Kader berhasil melakukan check-in Ibu Nifas (Langkah 1) ke antrean Meja 2', async ({ request }) => {
    // Buka sesi Posyandu terlebih dahulu oleh Bidan
    const bidanToken = await getToken(request, bidanUsername);
    let resStart = await request.post(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { posyandu_id: posyanduId }
    });
    expect(resStart.status()).toBe(200);

    // Kader check-in Ibu Nifas Normal
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuNifasNormalId }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('Check-in Ibu Nifas berhasil');
    expect(body.data.status_pelayanan).toBe('antri_meja_2');
    expect(body.data.jenis_kunjungan).toBe('posyandu');
    kunjNormalId = body.data.id;
  });

  test('M9-02 Role selain Kader ditolak melakukan check-in Nifas', async ({ request }) => {
    const bToken = await getToken(request, bidanUsername);
    let res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { id: ibuNifasCancelId }
    });
    expect(res.status()).toBe(403);

    const nToken = await getToken(request, nakesUsername);
    res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { id: ibuNifasCancelId }
    });
    expect(res.status()).toBe(403);
  });

  test('M9-04 Check-in Nifas gagal jika Ibu belum memiliki catatan persalinan', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuBelumSalinId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('belum memiliki catatan persalinan');
  });

  test('M9-05 Check-in Nifas gagal jika sudah melakukan check-in pada sesi hari yang sama', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuNifasNormalId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('sudah melakukan check-in hari ini');
  });

  test('M9-06 Kader gagal check-in Nifas dari Posyandu lain (Tenant scoping)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuNifasPosyanduBId }
    });
    expect([403, 404]).toContain(res.status());
  });

  test('M9-07 Check-in Nifas gagal jika ID sasaran tidak valid atau kosong', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    let res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: 999999 }
    });
    expect(res.status()).toBe(422);

    res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  // =========================================================================
  // 2. PEMBATALAN CHECK-IN (MEJA 2)
  // =========================================================================

  test('M9-10 Role selain Kader ditolak membatalkan kunjungan Nifas', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const resCheckIn = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuNifasCancelId }
    });
    expect(resCheckIn.status()).toBe(201);
    kunjCancelId = (await resCheckIn.json()).data.id;

    const bToken = await getToken(request, bidanUsername);
    let res = await request.delete(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjCancelId}`, {
      headers: { Authorization: `Bearer ${bToken}` }
    });
    expect(res.status()).toBe(403);
  });

  test('M9-08 Kader berhasil membatalkan check-in Nifas saat masih di Meja 2', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjCancelId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('berhasil dibatalkan');
  });

  // =========================================================================
  // 3. READ-ONLY: SHOW DETAIL KUNJUNGAN PNC
  // =========================================================================

  test('M9-11 Semua role terautentikasi dapat melihat detail satu kunjungan PNC', async ({ request }) => {
    const kpsToken = await getToken(request, kpsUsername);
    let res = await request.get(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(res.status()).toBe(200);
    let body = await res.json();
    expect(body.data.id).toBe(kunjNormalId);
    expect(body.data.kehamilan).toBeDefined();

    res = await request.get(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res.status()).toBe(200);
  });

  // =========================================================================
  // 4. LANGKAH 2: PENIMBANGAN & PENGUKURAN (UKUR)
  // =========================================================================

  test('M9-13 Langkah 2 Nifas gagal jika field wajib (berat_badan/lila) tidak lengkap', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 55.0 } // tanpa lila
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors.lila).toBeDefined();
  });

  test('M9-14 Langkah 2 Nifas gagal jika nilai di luar rentang validasi (BB > 150 kg)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    let res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 200.0, lila: 26.0 } // BB > 150 kg
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors.berat_badan).toBeDefined();

    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 25.0, lila: 26.0 } // BB < 30 kg
    });
    expect(res.status()).toBe(422);
  });

  test('M9-15 Bidan ditolak mengisi Langkah 2 Nifas saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 55.0, lila: 26.0 }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 2 hanya boleh dilakukan oleh Kader');
  });

  test('M9-16 Role non-operasional (Kepala Puskesmas / Admin) ditolak mengisi Langkah 2 Nifas', async ({ request }) => {
    const token = await getToken(request, kpsUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 55.0, lila: 26.0 }
    });
    expect(res.status()).toBe(403);
  });

  test('M9-12 Kader berhasil mengisi Langkah 2 Nifas (Berat Badan & LiLA)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 55.5, lila: 26.0 }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status_pelayanan).toBe('antri_meja_3');
    expect(Number(body.data.berat_badan)).toBe(55.5);
    expect(Number(body.data.lila)).toBe(26);
    expect(body.data.kader_pengukur_id).toBeDefined();

    // Check-in ibu nifas lainnya untuk keperluan meja berikutnya dan sweeping
    const rBidan = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuNifasBidanMeja4Id }
    });
    kunjBidanMeja4Id = (await rBidan.json()).data.id;
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjBidanMeja4Id}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 58.0, lila: 27.0 }
    });

    const rSw1 = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuSweepingId }
    });
    kunjSweepingId = (await rSw1.json()).data.id;

    const rSw2 = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuSweeping2Id }
    });
    kunjSweeping2Id = (await rSw2.json()).data.id;

    const rSw3 = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: ibuSweeping3Id }
    });
    kunjSweeping3Id = (await rSw3.json()).data.id;
  });

  test('M9-09 Kader gagal membatalkan check-in Nifas jika pelayanan sudah berjalan di Meja 3 atau lebih', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('pelayanan sudah berjalan');
  });

  // =========================================================================
  // 5. LANGKAH 3: PENCATATAN BUKU KIA / KMS (CATAT)
  // =========================================================================

  test('M9-17 Langkah 3 Nifas gagal jika pasien masih di Langkah 2 (antri_meja_2)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjSweepingId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('belum melewati Langkah 2');
  });

  test('M9-18 Bidan ditolak mengisi Langkah 3 Nifas saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 3 hanya boleh dilakukan oleh Kader');
  });

  test('M9-19 Kader berhasil mengisi Langkah 3 Nifas (Catat Buku KIA, antri_meja_3 -> antri_meja_4)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status_pelayanan).toBe('antri_meja_4');
    expect(body.data.kader_pencatat_id).toBeDefined();

    // Lanjutkan juga kunjBidanMeja4Id ke antri_meja_4
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjBidanMeja4Id}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  });

  // =========================================================================
  // 6. LANGKAH 4: PELAYANAN KESEHATAN (TINDAKAN MEDIS PNC)
  // =========================================================================

  test('M9-20 Kader ditolak mengisi Langkah 4 Nifas saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '120/80', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Bidan atau Tenaga Kesehatan');
  });

  test('M9-21 Langkah 4 Nifas gagal jika kunjungan belum melewati Langkah 3', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjSweepingId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '120/80', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 3');
  });

  test('M9-22 Langkah 4 Nifas gagal jika data wajib (tekanan_darah/pemberian_vit_a) kosong', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toBeDefined();
  });

  test('M9-23 Bidan berhasil mengisi Langkah 4 Nifas saat sesi live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjBidanMeja4Id}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '110/70', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('antri_meja_5');
    expect(body.data.nakes_tindakan_id).toBeDefined();
  });

  test('M9-24 Tenaga Kesehatan (Nakes) yang ditugaskan berhasil mengisi Langkah 4 Nifas', async ({ request }) => {
    const token = await getToken(request, nakesUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '120/80', pemberian_vit_a: false }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('antri_meja_5');
    expect(body.data.nakes_tindakan_id).toBeDefined();
  });

  // =========================================================================
  // 7. LANGKAH 5: EDUKASI & PENYULUHAN (EDUKASI)
  // =========================================================================

  test('M9-25 Langkah 5 Nifas gagal jika kunjungan belum melewati Langkah 4', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjSweepingId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: 'Penyuluhan Nifas', menyusui: true }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 4');
  });

  test('M9-26 Bidan ditolak mengisi Langkah 5 Nifas saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: 'Penyuluhan Nifas', menyusui: true }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 5 hanya boleh dilakukan oleh Kader');
  });

  test('M9-27 Langkah 5 Nifas gagal jika field wajib (edukasi/menyusui) tidak lengkap', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toBeDefined();
  });

  test('M9-28 Kader berhasil mengisi Langkah 5 Nifas — Edukasi Menyusui & KB Pasca-Salin (antri_meja_5 -> selesai)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        edukasi: 'Konseling pentingnya ASI eksklusif dan perawatan masa nifas.',
        menyusui: true,
        kb_pasca_persalinan: 'IUD'
      }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status_pelayanan).toBe('selesai');
    expect(body.data.kader_penyuluh_id).toBeDefined();

    // Selesaikan juga kunjBidanMeja4Id
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjBidanMeja4Id}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: 'Edukasi Nifas', menyusui: true, kb_pasca_persalinan: 'Kondom' }
    });
  });

  // =========================================================================
  // 8. REVISI HISTORIS (DATA LAMPAU / BUKAN HARI INI)
  // =========================================================================

  test('M9-29 Bidan berhasil merevisi data Langkah 4 kunjungan Nifas historis', async ({ request }) => {
    // Ubah tanggal jadwal sesi menjadi kemarin agar tergolong historis
    try {
      execSync(`E:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe artisan tinker --execute="\\App\\Models\\JadwalPosyandu::find(${jadwalPosyanduId})->update(['tanggal_sesi' => now()->subDay()->toDateString()]);"`, { cwd: 'e:\\laragon\\www\\api-posyandu-ilp' });
    } catch (e) {
      console.error("Gagal update tanggal_sesi via tinker:", e);
    }

    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '125/82', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.tekanan_darah).toBe('125/82');
  });

  test('M9-30 Kader dan Nakes ditolak merevisi kunjungan Nifas historis (data terkunci)', async ({ request }) => {
    const kToken = await getToken(request, kaderUsername);
    let res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { tekanan_darah: '120/80', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(403);
    let body = await res.json();
    expect(body.message).toContain('Hanya Bidan yang dapat merevisi riwayat lama');

    const nToken = await getToken(request, nakesUsername);
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { tekanan_darah: '120/80', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(403);
  });

  // =========================================================================
  // 9. SWEEPING / KUNJUNGAN RUMAH
  // =========================================================================

  test('M9-31 Memulai Sweeping Nifas gagal jika status kunjungan bukan mangkir', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    // kunjNormalId sudah berstatus 'selesai'
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('bukan mangkir');
  });

  test('M9-32 Seluruh role operasional (Bidan, Kader, Nakes) berhasil memulai Sweeping Nifas mangkir', async ({ request }) => {
    // Tutup sesi secara paksa agar sisa kunjungan (kunjSweepingId, 2, 3) menjadi 'mangkir'
    const bToken = await getToken(request, bidanUsername);
    await request.post(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/close`, {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { posyandu_id: posyanduId, force: true }
    });

    // 1. Bidan memulai sweeping pada kunjSweepingId
    let res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjSweepingId}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${bToken}` }
    });
    expect(res.status()).toBe(200);
    let body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 2. Kader memulai sweeping pada kunjSweeping2Id
    const kToken = await getToken(request, kaderUsername);
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjSweeping2Id}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${kToken}` }
    });
    expect(res.status()).toBe(200);
    body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 3. Nakes memulai sweeping pada kunjSweeping3Id
    const nToken = await getToken(request, nakesUsername);
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjSweeping3Id}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${nToken}` }
    });
    expect(res.status()).toBe(200);
    body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');
  });

  test('M9-33 Saat mode Sweeping, aturan urutan meja dilonggarkan dan seluruh role operasional (Kader, Bidan, Nakes) dapat mengisi semua langkah', async ({ request }) => {
    const kToken = await getToken(request, kaderUsername);
    const bToken = await getToken(request, bidanUsername);
    const nToken = await getToken(request, nakesUsername);

    // Bidan mengisi Langkah 2 pada kunjSweeping2Id
    let res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjSweeping2Id}/ukur`, {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { berat_badan: 54.0, lila: 25.5 }
    });
    expect(res.status()).toBe(200);

    // Kader langsung mengisi Langkah 4 (Tindakan) pada kunjSweepingId tanpa hambatan urutan meja
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjSweepingId}/tindakan`, {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { tekanan_darah: '115/75', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(200);

    // Nakes langsung mengisi Langkah 5 (Edukasi) pada kunjSweeping3Id
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjSweeping3Id}/edukasi`, {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { edukasi: 'Konseling gizi ibu menyusui dan vitamin saat sweeping', menyusui: true }
    });
    expect(res.status()).toBe(200);
  });

  // =========================================================================
  // 10. DETAIL LENGKAP & RELASI
  // =========================================================================

  test('M9-34 Detail kunjungan Nifas memuat relasi lengkap ibu, kehamilan/persalinan, dan petugas tiap meja', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.get(`http://api-posyandu-ilp.test/api/v1/kunjungan/nifas/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.kehamilan).toBeDefined();
    expect(body.data.jadwal_posyandu).toBeDefined();
    expect(body.data.kader_pendaftaran).toBeDefined();
    expect(body.data.kader_pengukur).toBeDefined();
    expect(body.data.kader_pencatat).toBeDefined();
    expect(body.data.nakes_tindakan).toBeDefined();
    expect(body.data.kader_penyuluh).toBeDefined();
  });

});
