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

let bumilNormalId: number;
let bumilKekId: number;
let bumilCancelId: number;
let bumilNoKehamilanId: number;
let bumilPosyanduBId: number;
let bumilBidanMeja4Id: number;
let bumilSweepingId: number;
let bumilSweeping2Id: number;
let bumilSweeping3Id: number;

let kunjNormalId: number;
let kunjKekId: number;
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

  // Fetch roles
  let resBidan = await request.get(`http://api-posyandu-ilp.test/api/v1/master/user?role=bidan`, { headers: { Authorization: `Bearer ${adminToken}` } });
  bidanUsername = (await resBidan.json()).data.data[0].username;

  let resKader = await request.get(`http://api-posyandu-ilp.test/api/v1/master/user?role=kader`, { headers: { Authorization: `Bearer ${adminToken}` } });
  kaderUsername = (await resKader.json()).data.data[0].username;

  let resKps = await request.get(`http://api-posyandu-ilp.test/api/v1/master/user?role=kepala_puskesmas`, { headers: { Authorization: `Bearer ${adminToken}` } });
  kpsUsername = (await resKps.json()).data.data[0].username;

  let resKi = await request.get(`http://api-posyandu-ilp.test/api/v1/master/user?role=koordinator_imunisasi`, { headers: { Authorization: `Bearer ${adminToken}` } });
  kiUsername = (await resKi.json()).data.data[0].username;

  // Create new Nakes
  const ts = Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000).toString();
  let resNakes = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `nks_bm_${ts}`, password: 'password123', nama_lengkap: 'Nakes Bumil', jenis_kelamin: 'P', role: 'nakes' }
  });
  const nakesBody = await resNakes.json();
  if (!resNakes.ok()) console.error("Error create Nakes:", nakesBody);
  const nakes = nakesBody.data;
  nakesUsername = nakes.username;

  // Create Posyandu A and Posyandu B
  let res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu Bumil A ${ts}`, alamat_lengkap: 'Alamat Bumil A', nagari_id: 1 }
  });
  posyanduId = (await res.json()).data.id;

  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu Bumil B ${ts}`, alamat_lengkap: 'Alamat Bumil B', nagari_id: 1 }
  });
  posyanduBId = (await res.json()).data.id;

  // Bind Users to Posyandu A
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

  // Create Ibu Hamil helper
  const bidanToken = await getToken(request, bidanUsername);
  const nikBase = '1302' + Math.floor(10000000 + Math.random() * 90000000).toString(); // 12 digits
  let bumilCounter = 0;
  const createBumil = async (targetPosId: number, lilaBaseline = 26.0) => {
    bumilCounter++;
    const suffix = bumilCounter.toString().padStart(4, '0');
    const nik = `${nikBase}${suffix}`; // exactly 16 digits
    let r = await request.post('http://api-posyandu-ilp.test/api/v1/sasaran/bumil', {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: {
        nik,
        no_kk: '1302000000000001',
        nama_ibu: `Ny. Bumil ${suffix}`,
        tanggal_lahir: '1995-05-15',
        kehamilan_ke: 1,
        jarak_tahun: 0,
        jarak_bulan: 0,
        berat_badan_sebelum_hamil: 55.0,
        tinggi_badan: 158.0,
        lila_baseline: lilaBaseline,
        hpht_pendaftaran: '2026-07-01',
        kepemilikan_buku_kia: 1,
        nama_suami: 'Tn. Suami',
        alamat_lengkap: 'Jl. Melati',
        nagari_id: 1,
        posyandu_id: targetPosId
      }
    });
    const b = await r.json();
    if (!r.ok()) console.error("Error createBumil:", b);
    return b.data.id;
  };

  bumilNormalId = await createBumil(posyanduId, 27.0);
  bumilCancelId = await createBumil(posyanduId, 25.0);
  bumilBidanMeja4Id = await createBumil(posyanduId, 26.0);
  bumilKekId = await createBumil(posyanduId, 21.5);
  bumilSweepingId = await createBumil(posyanduId, 26.0);
  bumilSweeping2Id = await createBumil(posyanduId, 25.5);
  bumilSweeping3Id = await createBumil(posyanduId, 25.0);

  // Bumil tanpa kehamilan aktif (ditutup kehamilannya)
  bumilNoKehamilanId = await createBumil(posyanduId, 25.0);
  await request.put(`http://api-posyandu-ilp.test/api/v1/sasaran/bumil/${bumilNoKehamilanId}/tutup-kehamilan`, {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: { status: 'selesai', tanggal_selesai: '2026-09-01', persalinan_ke: 1, tempat_persalinan: 'RS' }
  });

  // Bumil di Posyandu B
  bumilPosyanduBId = await createBumil(posyanduBId, 25.0);
});

test.describe.serial('Modul 8: Pelayanan Kunjungan Ibu Hamil (Siklus Lengkap & Sweeping)', () => {

  // =========================================================================
  // 1. LANGKAH 1: PENDAFTARAN (CHECK-IN)
  // =========================================================================

  test('M8-03 Check-in Bumil gagal jika sesi Posyandu belum dibuka oleh Bidan', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: bumilNormalId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Sesi Posyandu belum dibuka');
  });

  test('M8-01 Kader berhasil melakukan check-in Ibu Hamil (Langkah 1) ke antrean Meja 2', async ({ request }) => {
    // Buka sesi terlebih dahulu oleh Bidan
    const bidanToken = await getToken(request, bidanUsername);
    let resStart = await request.post(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { posyandu_id: posyanduId }
    });
    expect(resStart.status()).toBe(200);

    // Kader check-in Bumil Normal
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: bumilNormalId }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('Check-in Ibu Hamil berhasil');
    expect(body.data.status_pelayanan).toBe('antri_meja_2');
    expect(body.data.jenis_kunjungan).toBe('posyandu');
    kunjNormalId = body.data.id;
  });

  test('M8-02 Role selain Kader ditolak melakukan check-in Bumil', async ({ request }) => {
    // Uji dengan Bidan
    const bToken = await getToken(request, bidanUsername);
    let res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { id: bumilCancelId }
    });
    expect(res.status()).toBe(403);

    // Uji dengan Nakes
    const nToken = await getToken(request, nakesUsername);
    res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { id: bumilCancelId }
    });
    expect(res.status()).toBe(403);
  });

  test('M8-04 Check-in Bumil gagal jika Ibu Hamil tidak memiliki riwayat kehamilan aktif', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: bumilNoKehamilanId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('tidak memiliki status kehamilan aktif');
  });

  test('M8-05 Check-in Bumil gagal jika sudah melakukan check-in pada sesi hari yang sama', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: bumilNormalId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('sudah melakukan check-in hari ini');
  });

  test('M8-06 Kader gagal check-in Bumil dari Posyandu lain', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: bumilPosyanduBId }
    });
    expect([403, 404]).toContain(res.status());
  });

  test('M8-07 Check-in Bumil gagal jika ID sasaran tidak valid atau kosong', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    let res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);

    res = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: 9999999 }
    });
    expect(res.status()).toBe(422);
  });

  // =========================================================================
  // 2. PEMBATALAN PENDAFTARAN (DESTROY / MEJA 2)
  // =========================================================================

  test('M8-10 Role selain Kader ditolak membatalkan kunjungan Bumil', async ({ request }) => {
    // Check-in bumilCancelId dulu oleh Kader
    const kToken = await getToken(request, kaderUsername);
    let resCheck = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { id: bumilCancelId }
    });
    expect(resCheck.status()).toBe(201);
    kunjCancelId = (await resCheck.json()).data.id;

    // Bidan mencoba delete
    const bToken = await getToken(request, bidanUsername);
    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjCancelId}`, {
      headers: { Authorization: `Bearer ${bToken}` }
    });
    expect(res.status()).toBe(403);
  });

  test('M8-08 Kader berhasil membatalkan check-in Bumil yang masih di Meja 2', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjCancelId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('berhasil dibatalkan');
  });

  // =========================================================================
  // 3. DETAIL KUNJUNGAN (SHOW)
  // =========================================================================

  test('M8-11 Semua role dapat melihat detail kunjungan Bumil (ANC)', async ({ request }) => {
    // Check in bumil-bumil pendukung untuk alur berikutnya
    const kToken = await getToken(request, kaderUsername);
    let r = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { id: bumilKekId }
    });
    kunjKekId = (await r.json()).data.id;

    r = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { id: bumilBidanMeja4Id }
    });
    kunjBidanMeja4Id = (await r.json()).data.id;

    r = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { id: bumilSweepingId }
    });
    kunjSweepingId = (await r.json()).data.id;

    r = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { id: bumilSweeping2Id }
    });
    kunjSweeping2Id = (await r.json()).data.id;

    r = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/check-in', {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { id: bumilSweeping3Id }
    });
    kunjSweeping3Id = (await r.json()).data.id;

    // Show dengan Admin Token
    const res = await request.get(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.id).toBe(kunjNormalId);
    expect(body.data.ibu_hamil).toBeDefined();
    expect(body.data.jadwal_posyandu).toBeDefined();
  });

  // =========================================================================
  // 4. LANGKAH 2: PENGUKURAN ANTROPOMETRI (UKUR)
  // =========================================================================

  test('M8-13 Langkah 2 Bumil gagal jika field wajib (berat/tinggi/lila) tidak lengkap', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 60, tinggi: 158 } // lila missing
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors?.lila).toBeDefined();
  });

  test('M8-14 Langkah 2 Bumil gagal jika nilai di luar rentang validasi', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 20, tinggi: 158, lila: 27 } // berat < 30 kg
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors?.berat).toBeDefined();
  });

  test('M8-15 Bidan ditolak mengisi Langkah 2 Bumil saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 60, tinggi: 158, lila: 27 }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Kader');
  });

  test('M8-16 Role non-operasional (Kepala Puskesmas) ditolak mengisi Langkah 2 Bumil', async ({ request }) => {
    const token = await getToken(request, kpsUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 60, tinggi: 158, lila: 27 }
    });
    expect(res.status()).toBe(403);
  });

  test('M8-12 Kader berhasil mengisi Langkah 2 Bumil (BB, TB, LiLA) & sinkronisasi TB ke master', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    // Isi kunjNormalId dengan LiLA normal (27.0 cm) dan TB 160 cm
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 60, tinggi: 160, lila: 27 }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('antri_meja_3');
    expect(body.data.kader_pengukur_id).toBeDefined();

    // Verifikasi sinkronisasi tinggi_badan pada master data Ibu Hamil
    const resMaster = await request.get(`http://api-posyandu-ilp.test/api/v1/sasaran/bumil/${bumilNormalId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(resMaster.status()).toBe(200);
    const masterBody = await resMaster.json();
    expect(Number(masterBody.data.tinggi_badan)).toBe(160);

    // Isi kunjKekId dengan LiLA < 23.5 cm (21.5 cm) untuk pengujian MT KEK nanti
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjKekId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 48, tinggi: 155, lila: 21.5 }
    });

    // Isi kunjBidanMeja4Id
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjBidanMeja4Id}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 62, tinggi: 160, lila: 28 }
    });
  });

  test('M8-09 Kader gagal membatalkan check-in Bumil yang sudah melewati Langkah 2', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('pelayanan sudah berjalan');
  });

  // =========================================================================
  // 5. LANGKAH 3: PENCATATAN BUKU KIA (CATAT)
  // =========================================================================

  test('M8-18 Langkah 3 Bumil gagal jika kunjungan masih antri_meja_2', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    // kunjSweepingId masih antri_meja_2
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjSweepingId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 2');
  });

  test('M8-19 Bidan ditolak mengisi Langkah 3 Bumil saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Kader');
  });

  test('M8-17 Kader berhasil mengisi Langkah 3 Bumil (Catat KIA, antri_meja_3 -> antri_meja_4)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('antri_meja_4');
    expect(body.data.kader_pencatat_id).toBeDefined();

    // Advance kunjKekId dan kunjBidanMeja4Id
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjKekId}/catat`, { headers: { Authorization: `Bearer ${token}` } });
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjBidanMeja4Id}/catat`, { headers: { Authorization: `Bearer ${token}` } });
  });

  // =========================================================================
  // 6. LANGKAH 4: TINDAKAN MEDIS ANC (TINDAKAN)
  // =========================================================================

  test('M8-22 Kader ditolak mengisi Langkah 4 Bumil saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '120/80', ttd_diterima: 30, rujuk: false }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Bidan atau Tenaga Kesehatan');
  });

  test('M8-23 Langkah 4 Bumil gagal jika kunjungan belum melewati Langkah 3', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    // kunjSweepingId belum lewat Langkah 3
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjSweepingId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '120/80', ttd_diterima: 30, rujuk: false }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 3');
  });

  test('M8-24 Langkah 4 Bumil gagal jika data wajib kosong atau di luar rentang', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    let res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
    let body = await res.json();
    expect(body.errors?.tekanan_darah).toBeDefined();

    // ttd_diterima > 90
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '120/80', ttd_diterima: 100 }
    });
    expect(res.status()).toBe(422);
    body = await res.json();
    expect(body.errors?.ttd_diterima).toBeDefined();
  });

  test('M8-20 Bidan berhasil mengisi Langkah 4 Bumil saat sesi live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjBidanMeja4Id}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '110/70', ttd_diterima: 60, rujuk: false }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('antri_meja_5');
    expect(body.data.nakes_tindakan_id).toBeDefined();
  });

  test('M8-21 Tenaga Kesehatan (Nakes) yang ditugaskan berhasil mengisi Langkah 4 Bumil', async ({ request }) => {
    const token = await getToken(request, nakesUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '120/80', ttd_diterima: 30, rujuk: false }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('antri_meja_5');
    expect(body.data.nakes_tindakan_id).toBeDefined();

    // Advance kunjKekId
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjKekId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '100/60', ttd_diterima: 30, rujuk: false }
    });
  });

  // =========================================================================
  // 7. LANGKAH 5: EDUKASI & PENYULUHAN (EDUKASI)
  // =========================================================================

  test('M8-28 Langkah 5 Bumil gagal jika kunjungan belum melewati Langkah 4', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    // kunjSweepingId belum lewat Langkah 4
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjSweepingId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: true, mt_bumil_kek: false }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 4');
  });

  test('M8-29 Bidan ditolak mengisi Langkah 5 Bumil saat sesi Posyandu live hari H', async ({ request }) => {
    const token = await getToken(request, bidanUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: true, mt_bumil_kek: false }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Kader');
  });

  test('M8-26 Aturan ILP KEK: Jika LiLA normal (>= 23.5 cm), mt_bumil_kek otomatis di-override jadi false', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    // Bumil normal LiLA = 27 cm, dikirim mt_bumil_kek: true
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: true, mt_bumil_kek: true, mengikuti_kelas_ibu_hamil: true, mbg: false }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('selesai');
    expect(body.data.kader_penyuluh_id).toBeDefined();
    expect(Boolean(body.data.mt_bumil_kek)).toBe(false); // Override KEK protection
  });

  test('M8-27 Aturan ILP KEK: Jika LiLA < 23.5 cm (Bumil KEK), mt_bumil_kek: true berhasil disimpan', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    // Bumil KEK LiLA = 21.5 cm, dikirim mt_bumil_kek: true
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjKekId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: true, mt_bumil_kek: true, mengikuti_kelas_ibu_hamil: true, mbg: true }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('selesai');
    expect(Boolean(body.data.mt_bumil_kek)).toBe(true); // Bumil KEK disetujui menerima MT KEK
  });

  test('M8-25 Kader berhasil mengisi Langkah 5 Bumil dan menuntaskan kunjungan (antri_meja_5 -> selesai)', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjBidanMeja4Id}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: true, mt_bumil_kek: false, mengikuti_kelas_ibu_hamil: false, mbg: false }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('selesai');
  });

  // =========================================================================
  // 8. REVISI HISTORIS & PENUTUPAN SESI
  // =========================================================================

  test('M8-33 Bidan berhasil merevisi data kunjungan Bumil historis', async ({ request }) => {
    // 1. Tutup sesi posyandu untuk memicu status mangkir pada pasien yang belum tuntas
    const bidanToken = await getToken(request, bidanUsername);
    const resClose = await request.post(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/close`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { posyandu_id: posyanduId, force: true }
    });
    expect(resClose.status()).toBe(200);

    // 2. Ambil kunjungan id untuk sweeping dari daftar mangkir
    const resMangkir = await request.get(`http://api-posyandu-ilp.test/api/v1/antrean/mangkir`, {
      headers: { Authorization: `Bearer ${bidanToken}` }
    });
    const mangkirData = await resMangkir.json();
    const sweepingList = mangkirData.data?.ibu_hamil || mangkirData.data?.bumil || [];
    const sweeping2 = sweepingList.find((b: any) => b.id === bumilSweeping2Id);
    if (sweeping2) {
      kunjSweeping2Id = sweeping2.kunjungan_id;
    }

    // 3. Ubah tanggal jadwal menjadi kemarin via tinker
    try {
      execSync(`E:\\laragon\\bin\\php\\php-8.3.30-Win32-vs16-x64\\php.exe artisan tinker --execute="\\App\\Models\\JadwalPosyandu::find(${jadwalPosyanduId})->update(['tanggal_sesi' => now()->subDay()->toDateString()]);"`, { cwd: 'e:\\laragon\\www\\api-posyandu-ilp' });
    } catch (e) {
      console.error("Gagal update tanggal_sesi:", e);
    }

    // 4. Bidan merevisi data Langkah 4 kunjungan historis
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { tekanan_darah: '130/85', ttd_diterima: 30, rujuk: false }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.message).toContain('historis');
  });

  test('M8-34 Kader dan Nakes ditolak merevisi kunjungan Bumil historis', async ({ request }) => {
    const kToken = await getToken(request, kaderUsername);
    let res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { tekanan_darah: '130/85', ttd_diterima: 30, rujuk: false }
    });
    expect(res.status()).toBe(403);
    let body = await res.json();
    expect(body.message).toContain('Hanya Bidan yang dapat merevisi riwayat lama');

    const nToken = await getToken(request, nakesUsername);
    res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/tindakan`, {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { tekanan_darah: '130/85', ttd_diterima: 30, rujuk: false }
    });
    expect(res.status()).toBe(403);
  });

  // =========================================================================
  // 9. SWEEPING (KUNJUNGAN RUMAH)
  // =========================================================================

  test('M8-31 Memulai Sweeping gagal jika status kunjungan bukan mangkir', async ({ request }) => {
    const token = await getToken(request, kaderUsername);
    // kunjNormalId statusnya sudah selesai (bukan mangkir)
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjNormalId}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('bukan mangkir');
  });

  test('M8-30 Seluruh role operasional (Bidan, Kader, Nakes) berhasil memulai Sweeping untuk Bumil yang mangkir', async ({ request }) => {
    const bidanToken = await getToken(request, bidanUsername);
    const kaderToken = await getToken(request, kaderUsername);
    const nakesToken = await getToken(request, nakesUsername);

    // 1. Bidan memulai sweeping
    const resBidan = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjSweepingId}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${bidanToken}` }
    });
    expect(resBidan.status()).toBe(200);
    expect((await resBidan.json()).data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 2. Kader memulai sweeping
    const resKader = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjSweeping2Id}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${kaderToken}` }
    });
    expect(resKader.status()).toBe(200);
    expect((await resKader.json()).data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 3. Nakes memulai sweeping
    const resNakes = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjSweeping3Id}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${nakesToken}` }
    });
    expect(resNakes.status()).toBe(200);
    expect((await resNakes.json()).data.jenis_kunjungan).toBe('kunjungan_rumah');
  });

  test('M8-32 Saat mode Sweeping, aturan urutan meja dilonggarkan dan seluruh role operasional (Kader, Bidan, Nakes) dapat mengisi semua langkah', async ({ request }) => {
    const kaderToken = await getToken(request, kaderUsername);
    const bidanToken = await getToken(request, bidanUsername);
    const nakesToken = await getToken(request, nakesUsername);

    // 1. Kader langsung mengisi Langkah 4 (Tindakan) saat sweeping (diizinkan & urutan dilonggarkan)
    const resMeja4 = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjSweeping2Id}/tindakan`, {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: { tekanan_darah: '120/80', ttd_diterima: 30, rujuk: false }
    });
    expect(resMeja4.status()).toBe(200);

    // 2. Bidan mengisi Langkah 2 (Pengukuran) saat sweeping (diizinkan)
    const resMeja2 = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjSweepingId}/ukur`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { berat: 58, tinggi: 157, lila: 26 }
    });
    expect(resMeja2.status()).toBe(200);

    // 3. Nakes mengisi Langkah 5 (Edukasi) saat sweeping (diizinkan)
    const resMeja5 = await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/bumil/${kunjSweepingId}/edukasi`, {
      headers: { Authorization: `Bearer ${nakesToken}` },
      data: { edukasi: true, mt_bumil_kek: false, mengikuti_kelas_ibu_hamil: true, mbg: false }
    });
    expect(resMeja5.status()).toBe(200);
  });

});
