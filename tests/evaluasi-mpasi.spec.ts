import { test, expect } from '@playwright/test';

let adminToken: string;
let kpsToken: string;
let kiToken: string;
let kgToken: string;
let bidanToken: string;
let kaderToken: string;
let kaderBToken: string;
let nakesToken: string;
let pgAssignedToken: string;
let pgUnassignedToken: string;
let gizi7Token: string;

let posyanduId: number;
let posyanduBId: number;
let jadwalPosyanduId: number;
let jadwalMpasiId: number;

let balitaNormalId: number;
let balitaBId: number;
let balitaMudaId: number;
let balitaTuaId: number;
let balitaDuplikatId: number;
let balitaLiveBidanId: number;
let balitaLivePgId: number;
let balitaSweepingBidanId: number;
let balitaSweepingNakesId: number;
let balitaSweepingPgId: number;
let balitaLiveUpdateId: number;
let balitaSweepingUpdateId: number;
let balitaDeletePgId: number;
let balitaDeleteKgId: number;

let evaluasiLiveId: number;
let evaluasiSweepingId: number;
let evaluasiHistorisId: number = 4; // Data historis dari Balita 1 (jadwal MPASI 18 dengan petugas gizi_7)
let evaluasiDelPgId: number;
let evaluasiDelKgId: number;

const getToday = () => {
  const d = new Date();
  d.setHours(d.getHours() + 7); // Server Asia/Jakarta (WIB)
  return d.toISOString().split('T')[0];
};

const getTomorrow = () => {
  const d = new Date();
  d.setHours(d.getHours() + 7);
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
};

async function getToken(request: any, username: string) {
  const response = await request.post('http://api-posyandu-ilp.test/api/v1/auth/login', {
    data: { username, password: 'password123' }
  });
  if (!response.ok()) {
    const body = await response.text();
    throw new Error(`Login failed for ${username}: ${body}`);
  }
  const body = await response.json();
  return body.data.access_token;
}

async function createBalita(request: any, posId: number, monthsAgo: number, nameSuffix: string) {
  const d = new Date();
  d.setHours(d.getHours() + 7);
  d.setMonth(d.getMonth() - monthsAgo);
  const birthDate = d.toISOString().split('T')[0];
  const randNum = Math.floor(100000000000 + Math.random() * 900000000000).toString();
  const nik = `1301${randNum}`;

  const res = await request.post('http://api-posyandu-ilp.test/api/v1/sasaran/balita', {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: {
      nik,
      nama_anak: `Anak ${nameSuffix}`,
      tgl_lahir: birthDate,
      jenis_kelamin: 'L',
      anak_ke: 1,
      usia_hamil: 38,
      berat_lahir: 3.2,
      panjang_lahir: 50,
      lingkar_kepala_lahir: 34,
      punya_buku_kia: 1,
      kia_bayi_kecil: 0,
      imd: 1,
      nik_ortu: '1301000000100000',
      nama_ortu: `Ibu ${nameSuffix}`,
      alamat_lengkap: 'Alamat MPASI Test',
      nagari_id: 1,
      posyandu_id: posId,
    }
  });
  if (!res.ok()) {
    throw new Error(`Gagal create balita: ${await res.text()}`);
  }
  const json = await res.json();
  return json.data.id;
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(120000);

  adminToken = await getToken(request, 'admin');
  kpsToken = await getToken(request, 'kepala_puskesmas');
  kiToken = await getToken(request, 'koord_imunisasi');
  kgToken = await getToken(request, 'koord_gizi');

  // Petugas Gizi dari seeder: gizi_7 (petugas pada jadwal_mpasi 18) dan gizi_1 (unassigned)
  pgAssignedToken = await getToken(request, 'gizi_7');
  pgUnassignedToken = await getToken(request, 'gizi_1');

  const ts = Date.now().toString().slice(-6) + Math.floor(Math.random() * 1000).toString();

  // 1. Create Posyandu A & B
  let res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu MPASI A ${ts}`, alamat_lengkap: 'Alamat MPASI A', nagari_id: 1 }
  });
  posyanduId = (await res.json()).data.id;

  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/posyandu', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu MPASI B ${ts}`, alamat_lengkap: 'Alamat MPASI B', nagari_id: 1 }
  });
  posyanduBId = (await res.json()).data.id;

  // 2. Create Dedicated Test Users
  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `kdr_mp_${ts}`, password: 'password123', nama_lengkap: 'Kader MPASI A', jenis_kelamin: 'P', role: 'kader', posyandu_ids: [posyanduId] }
  });
  const kaderA = (await res.json()).data;

  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `kdr_b_mp_${ts}`, password: 'password123', nama_lengkap: 'Kader MPASI B', jenis_kelamin: 'P', role: 'kader', posyandu_ids: [posyanduBId] }
  });
  const kaderB = (await res.json()).data;

  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `bdn_mp_${ts}`, password: 'password123', nama_lengkap: 'Bidan MPASI', jenis_kelamin: 'P', role: 'bidan', posyandu_ids: [posyanduId, posyanduBId] }
  });
  const bidan = (await res.json()).data;

  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `nks_mp_${ts}`, password: 'password123', nama_lengkap: 'Nakes MPASI', jenis_kelamin: 'P', role: 'nakes', posyandu_ids: [posyanduId] }
  });
  const nakes = (await res.json()).data;

  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `pga_mp_${ts}`, password: 'password123', nama_lengkap: 'Petugas Gizi Assigned', jenis_kelamin: 'P', role: 'petugas_gizi', posyandu_ids: [posyanduId] }
  });
  const pgAssigned = (await res.json()).data;

  res = await request.post('http://api-posyandu-ilp.test/api/v1/master/user', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { username: `pgu_mp_${ts}`, password: 'password123', nama_lengkap: 'Petugas Gizi Unassigned', jenis_kelamin: 'P', role: 'petugas_gizi', posyandu_ids: [] }
  });
  const pgUnassigned = (await res.json()).data;

  kaderToken = await getToken(request, kaderA.username);
  kaderBToken = await getToken(request, kaderB.username);
  bidanToken = await getToken(request, bidan.username);
  nakesToken = await getToken(request, nakes.username);
  pgAssignedToken = await getToken(request, pgAssigned.username);
  pgUnassignedToken = await getToken(request, pgUnassigned.username);
  gizi7Token = await getToken(request, 'gizi_7');

  // 3. Create Jadwal Posyandu Hari Ini (disetujui)
  res = await request.post('http://api-posyandu-ilp.test/api/v1/jadwal-posyandu', {
    headers: { Authorization: `Bearer ${kiToken}` },
    data: { posyandu_id: posyanduId, tanggal_sesi: getToday(), petugas: [nakes.id] }
  });
  if (!res.ok()) {
    throw new Error(`Gagal create jadwal posyandu: ${await res.text()}`);
  }
  jadwalPosyanduId = (await res.json()).data.id;

  await request.patch(`http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/${jadwalPosyanduId}/approve`, {
    headers: { Authorization: `Bearer ${kpsToken}` },
    data: { status_acc: 'disetujui' }
  });

  // 4. Create Jadwal MPASI Hari Ini (disetujui, petugas: pgAssigned.id)
  res = await request.post('http://api-posyandu-ilp.test/api/v1/jadwal-mpasi', {
    headers: { Authorization: `Bearer ${kgToken}` },
    data: { jadwal_posyandu_id: jadwalPosyanduId, petugas: [pgAssigned.id] }
  });
  if (!res.ok()) {
    throw new Error(`Gagal create jadwal MPASI: ${await res.text()}`);
  }
  const resMpasiJson = await res.json();
  jadwalMpasiId = resMpasiJson.data.id;

  await request.patch(`http://api-posyandu-ilp.test/api/v1/jadwal-mpasi/${jadwalMpasiId}/approve`, {
    headers: { Authorization: `Bearer ${kpsToken}` },
    data: { status_acc: 'disetujui' }
  });

  // 5. Buka sesi Posyandu (start) oleh Bidan
  await request.post('http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/start', {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: { posyandu_id: posyanduId }
  });

  // 6. Buat Balitas via REST API
  balitaNormalId = await createBalita(request, posyanduId, 10, 'Normal');
  balitaBId = await createBalita(request, posyanduBId, 10, 'PosB');
  balitaMudaId = await createBalita(request, posyanduId, 3, 'Muda');
  balitaTuaId = await createBalita(request, posyanduId, 25, 'Tua');
  balitaDuplikatId = await createBalita(request, posyanduId, 10, 'Dup');
  balitaLiveBidanId = await createBalita(request, posyanduId, 10, 'LiveBidan');
  balitaLivePgId = await createBalita(request, posyanduId, 10, 'LivePg');
  balitaSweepingBidanId = await createBalita(request, posyanduId, 12, 'SwpBidan');
  balitaSweepingNakesId = await createBalita(request, posyanduId, 12, 'SwpNakes');
  balitaSweepingPgId = await createBalita(request, posyanduId, 12, 'SwpPg');
  balitaLiveUpdateId = await createBalita(request, posyanduId, 10, 'LiveUpd');
  balitaSweepingUpdateId = await createBalita(request, posyanduId, 12, 'SwpUpd');
  balitaDeletePgId = await createBalita(request, posyanduId, 10, 'DelPg');
  balitaDeleteKgId = await createBalita(request, posyanduId, 10, 'DelKg');

  // 7. Siapkan Kunjungan Rumah (Sweeping) untuk 4 balita sweeping
  const sweepingBalitaIds = [
    balitaSweepingBidanId,
    balitaSweepingNakesId,
    balitaSweepingPgId,
    balitaSweepingUpdateId
  ];
  const kunjSweepingIds: number[] = [];
  for (const bId of sweepingBalitaIds) {
    const ckRes = await request.post('http://api-posyandu-ilp.test/api/v1/kunjungan/balita/check-in', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: { id: bId }
    });
    kunjSweepingIds.push((await ckRes.json()).data.id);
  }

  // Tutup paksa sesi agar antrean menjadi 'mangkir'
  await request.post('http://api-posyandu-ilp.test/api/v1/jadwal-posyandu/close', {
    headers: { Authorization: `Bearer ${bidanToken}` },
    data: { posyandu_id: posyanduId, force: true }
  });

  // Mulai sweeping untuk ke-4 kunjungan
  for (const kId of kunjSweepingIds) {
    await request.put(`http://api-posyandu-ilp.test/api/v1/kunjungan/balita/${kId}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${kaderToken}` }
    });
  }


  // 8. Buat Initial Evaluasi MPASI
  // Evaluasi duplikat
  await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
    headers: { Authorization: `Bearer ${kaderToken}` },
    data: {
      balita_id: balitaDuplikatId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
    }
  });

  // Evaluasi Live untuk diupdate
  res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
    headers: { Authorization: `Bearer ${kaderToken}` },
    data: {
      balita_id: balitaLiveUpdateId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
      mpasi_sereal: true,
      mpasi_telur: true,
    }
  });
  evaluasiLiveId = (await res.json()).data.id;

  // Evaluasi Sweeping untuk diupdate
  res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
    headers: { Authorization: `Bearer ${kaderToken}` },
    data: {
      balita_id: balitaSweepingUpdateId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
      mpasi_daging_unggas: true,
    }
  });
  evaluasiSweepingId = (await res.json()).data.id;

  // Evaluasi Delete PG
  res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
    headers: { Authorization: `Bearer ${kaderToken}` },
    data: {
      balita_id: balitaDeletePgId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
    }
  });
  evaluasiDelPgId = (await res.json()).data.id;

  // Evaluasi Delete KG
  res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
    headers: { Authorization: `Bearer ${kaderToken}` },
    data: {
      balita_id: balitaDeleteKgId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
    }
  });
  evaluasiDelKgId = (await res.json()).data.id;
});

test.describe.serial('Modul 10: Pemantauan MPASI & Gizi Khusus', () => {

  // M10-01 Semua role terautentikasi dapat melihat riwayat evaluasi MPASI Balita di wilayahnya
  test('M10-01 Semua role terautentikasi dapat melihat riwayat evaluasi MPASI Balita di wilayahnya', async ({ request }) => {
    const tokens = [adminToken, kpsToken, kiToken, kgToken, bidanToken, kaderToken, nakesToken, pgAssignedToken];
    for (const token of tokens) {
      const res = await request.get(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/balita/${balitaNormalId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(res.status()).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
    }
  });

  // M10-02 Kader ditolak melihat riwayat MPASI Balita Posyandu lain (Tenant Scoping)
  test('M10-02 Kader ditolak melihat riwayat MPASI Balita Posyandu lain (Tenant Scoping)', async ({ request }) => {
    const res = await request.get(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/balita/${balitaBId}`, {
      headers: { Authorization: `Bearer ${kaderToken}` }
    });
    expect([403, 404]).toContain(res.status());
  });

  // M10-03 Melihat riwayat MPASI gagal jika ID Balita tidak ditemukan
  test('M10-03 Melihat riwayat MPASI gagal jika ID Balita tidak ditemukan', async ({ request }) => {
    const res = await request.get(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/balita/999999`, {
      headers: { Authorization: `Bearer ${kaderToken}` }
    });
    expect(res.status()).toBe(404);
  });

  // M10-04 Kader berhasil membuat evaluasi MPASI baru saat Sesi Live Posyandu (Hari H)
  test('M10-04 Kader berhasil membuat evaluasi MPASI baru saat Sesi Live Posyandu (Hari H)', async ({ request }) => {
    const payload = {
      balita_id: balitaNormalId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
      mpasi_sereal: true,
      mpasi_kacang: false,
      mpasi_susu: false,
      mpasi_daging_unggas: true,
      mpasi_telur: true,
      mpasi_buah_sayur_vita: true,
      mpasi_buah_sayur_lain: false,
      dapat_intervensi: false
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: payload
    });
    const body = await res.json();
    expect(res.status()).toBe(201);
    expect(body.status).toBe('success');
    expect(body.data.balita_id).toBe(balitaNormalId);
  });

  // M10-05 Bidan dan Nakes ditolak membuat evaluasi MPASI saat Sesi Live Hari H
  test('M10-05 Bidan dan Nakes ditolak membuat evaluasi MPASI saat Sesi Live Hari H', async ({ request }) => {
    const payload = {
      balita_id: balitaLiveBidanId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
      mpasi_sereal: true
    };
    for (const token of [bidanToken, nakesToken]) {
      const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
        headers: { Authorization: `Bearer ${token}` },
        data: payload
      });
      expect(res.status()).toBe(403);
      const body = await res.json();
      expect(body.message).toContain('Saat sesi Posyandu, form awal MPASI hanya boleh diisi oleh Kader');
    }
  });

  // M10-06 Petugas Gizi ditolak membuat evaluasi MPASI saat Sesi Live Hari H
  test('M10-06 Petugas Gizi ditolak membuat evaluasi MPASI saat Sesi Live Hari H', async ({ request }) => {
    const payload = {
      balita_id: balitaLivePgId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
      mpasi_sereal: true
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${pgAssignedToken}` },
      data: payload
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Saat sesi Posyandu, form awal MPASI hanya boleh diisi oleh Kader');
  });

  // M10-07 Bidan berhasil membuat evaluasi MPASI saat mode Sweeping (Kunjungan Rumah)
  test('M10-07 Bidan berhasil membuat evaluasi MPASI saat mode Sweeping (Kunjungan Rumah)', async ({ request }) => {
    const payload = {
      balita_id: balitaSweepingBidanId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
      mpasi_sereal: true,
      mpasi_daging_unggas: true
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: payload
    });
    const body = await res.json();
    expect(res.status()).toBe(201);
    expect(body.status).toBe('success');
  });

  // M10-08 Tenaga Kesehatan (Nakes) berhasil membuat evaluasi MPASI saat mode Sweeping
  test('M10-08 Tenaga Kesehatan (Nakes) berhasil membuat evaluasi MPASI saat mode Sweeping', async ({ request }) => {
    const payload = {
      balita_id: balitaSweepingNakesId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true,
      mpasi_telur: true
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${nakesToken}` },
      data: payload
    });
    const body = await res.json();
    expect(res.status()).toBe(201);
    expect(body.status).toBe('success');
  });

  // M10-09 Petugas Gizi dan Koordinator Gizi tetap ditolak membuat evaluasi awal saat Sweeping
  test('M10-09 Petugas Gizi dan Koordinator Gizi tetap ditolak membuat evaluasi awal saat Sweeping', async ({ request }) => {
    const payload = {
      balita_id: balitaSweepingPgId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true
    };
    for (const token of [pgAssignedToken, kgToken]) {
      const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
        headers: { Authorization: `Bearer ${token}` },
        data: payload
      });
      expect(res.status()).toBe(403);
      const body = await res.json();
      expect(body.message).toContain('Saat sweeping, form awal MPASI hanya boleh diisi oleh Kader, Bidan, atau Nakes');
    }
  });

  // M10-10 Role non-operasional (Admin, KPS, KI) ditolak membuat evaluasi MPASI
  test('M10-10 Role non-operasional (Admin, KPS, KI) ditolak membuat evaluasi MPASI', async ({ request }) => {
    const payload = {
      balita_id: balitaNormalId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true
    };
    for (const token of [adminToken, kpsToken, kiToken]) {
      const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
        headers: { Authorization: `Bearer ${token}` },
        data: payload
      });
      expect(res.status()).toBe(403);
    }
  });

  // M10-11 Kader Posyandu A ditolak membuat evaluasi MPASI untuk Balita Posyandu B
  test('M10-11 Kader Posyandu A ditolak membuat evaluasi MPASI untuk Balita Posyandu B', async ({ request }) => {
    const payload = {
      balita_id: balitaBId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: payload
    });
    expect([403, 404]).toContain(res.status());
  });

  // M10-12 Pembuatan evaluasi MPASI gagal jika usia Balita di bawah 6 bulan (< 6 bulan)
  test('M10-12 Pembuatan evaluasi MPASI gagal jika usia Balita di bawah 6 bulan (< 6 bulan)', async ({ request }) => {
    const payload = {
      balita_id: balitaMudaId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: payload
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors?.tanggal_monitoring?.[0]).toContain('Evaluasi MPASI hanya untuk balita usia 6-23 bulan');
  });

  // M10-13 Pembuatan evaluasi MPASI gagal jika usia Balita di atas 23 bulan (> 23 bulan)
  test('M10-13 Pembuatan evaluasi MPASI gagal jika usia Balita di atas 23 bulan (> 23 bulan)', async ({ request }) => {
    const payload = {
      balita_id: balitaTuaId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: payload
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors?.tanggal_monitoring?.[0]).toContain('Evaluasi MPASI hanya untuk balita usia 6-23 bulan');
  });

  // M10-14 Evaluasi MPASI gagal jika Balita sudah memiliki evaluasi pada triwulan/kuartal yang sama
  test('M10-14 Evaluasi MPASI gagal jika Balita sudah memiliki evaluasi pada triwulan/kuartal yang sama', async ({ request }) => {
    const payload = {
      balita_id: balitaDuplikatId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getToday(),
      asi: true
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: payload
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors?.tanggal_monitoring?.[0]).toContain('Satu anak hanya boleh dievaluasi 1 kali per triwulan kalender');
  });

  // M10-15 Evaluasi MPASI gagal jika Jadwal MPASI belum disetujui atau ID tidak valid
  test('M10-15 Evaluasi MPASI gagal jika Jadwal MPASI belum disetujui atau ID tidak valid', async ({ request }) => {
    const payload = {
      balita_id: balitaNormalId.toString(),
      jadwal_mpasi_id: 999999,
      tanggal_monitoring: getToday(),
      asi: true
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: payload
    });
    expect(res.status()).toBe(422);
  });

  // M10-16 Evaluasi MPASI gagal jika tanggal_monitoring di masa depan (melebihi hari ini)
  test('M10-16 Evaluasi MPASI gagal jika tanggal_monitoring di masa depan (melebihi hari ini)', async ({ request }) => {
    const payload = {
      balita_id: balitaNormalId.toString(),
      jadwal_mpasi_id: jadwalMpasiId,
      tanggal_monitoring: getTomorrow(),
      asi: true
    };
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: payload
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors?.tanggal_monitoring).toBeDefined();
  });

  // M10-17 Kader berhasil merevisi data evaluasi MPASI hari ini pada Sesi Live
  test('M10-17 Kader berhasil merevisi data evaluasi MPASI hari ini pada Sesi Live', async ({ request }) => {
    const payload = {
      tanggal_monitoring: getToday(),
      mpasi_sereal: false,
      mpasi_telur: true
    };
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiLiveId}`, {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: payload
    });
    const body = await res.json();
    expect(res.status()).toBe(200);
    expect(body.status).toBe('success');
    expect(body.data.mpasi_sereal).toBe(false);
  });

  // M10-18 Bidan dan Nakes ditolak merevisi evaluasi MPASI hari ini saat Sesi Live Posyandu
  test('M10-18 Bidan dan Nakes ditolak merevisi evaluasi MPASI hari ini saat Sesi Live Posyandu', async ({ request }) => {
    const payload = {
      tanggal_monitoring: getToday(),
      mpasi_sereal: false
    };
    for (const token of [bidanToken, nakesToken]) {
      const res = await request.put(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiLiveId}`, {
        headers: { Authorization: `Bearer ${token}` },
        data: payload
      });
      expect(res.status()).toBe(403);
      const body = await res.json();
      expect(body.message).toContain('Hanya Kader (pembuat input) atau Petugas Gizi (pengawas) yang dapat mengedit data MPASI saat sesi Posyandu');
    }
  });

  // M10-19 Petugas Gizi pengawas berhasil merevisi data evaluasi MPASI hari ini
  test('M10-19 Petugas Gizi pengawas berhasil merevisi data evaluasi MPASI hari ini', async ({ request }) => {
    const payload = {
      tanggal_monitoring: getToday(),
      mpasi_telur: false
    };
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiLiveId}`, {
      headers: { Authorization: `Bearer ${pgAssignedToken}` },
      data: payload
    });
    const body = await res.json();
    expect(res.status()).toBe(200);
    expect(body.status).toBe('success');
    expect(body.data.mpasi_telur).toBe(false);
  });

  // M10-20 Bidan dan Nakes berhasil merevisi evaluasi MPASI hari ini saat mode Sweeping
  test('M10-20 Bidan dan Nakes berhasil merevisi evaluasi MPASI hari ini saat mode Sweeping', async ({ request }) => {
    const payload = {
      tanggal_monitoring: getToday(),
      mpasi_daging_unggas: false
    };
    const res = await request.put(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiSweepingId}`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: payload
    });
    const body = await res.json();
    expect(res.status()).toBe(200);
    expect(body.status).toBe('success');
  });

  // M10-21 Kader, Bidan, dan Nakes ditolak merevisi evaluasi MPASI historis (data lampau)
  test('M10-21 Kader, Bidan, dan Nakes ditolak merevisi evaluasi MPASI historis (data lampau)', async ({ request }) => {
    const payload = {
      tanggal_monitoring: '2026-03-14',
      mpasi_sereal: true
    };
    for (const token of [kaderToken, bidanToken, nakesToken]) {
      const res = await request.put(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiHistorisId}`, {
        headers: { Authorization: `Bearer ${token}` },
        data: payload
      });
      expect(res.status()).toBe(403);
      const body = await res.json();
      expect(body.message).toContain('Data riwayat MPASI terkunci. Revisi histori HANYA boleh dilakukan oleh Petugas Gizi atau Koordinator Gizi');
    }
  });

  // M10-22 Petugas Gizi tidak ditugaskan ditolak merevisi data historis, Petugas Gizi ditugaskan & Koordinator Gizi berhasil
  test('M10-22 Petugas Gizi tidak ditugaskan ditolak merevisi data historis, Petugas Gizi ditugaskan & Koordinator Gizi berhasil', async ({ request }) => {
    const payload = {
      tanggal_monitoring: '2026-03-14',
      mpasi_sereal: false
    };

    // PG Unassigned (gizi_1) DITOLAK karena bukan petugas di jadwal 18
    const resUnassigned = await request.put(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiHistorisId}`, {
      headers: { Authorization: `Bearer ${pgUnassignedToken}` },
      data: payload
    });
    expect(resUnassigned.status()).toBe(403);

    // PG Assigned (gizi_7) BERHASIL
    const resAssigned = await request.put(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiHistorisId}`, {
      headers: { Authorization: `Bearer ${gizi7Token}` },
      data: payload
    });
    expect(resAssigned.status()).toBe(200);

    // Koordinator Gizi BERHASIL
    const resKg = await request.put(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiHistorisId}`, {
      headers: { Authorization: `Bearer ${kgToken}` },
      data: payload
    });
    expect(resKg.status()).toBe(200);
  });

  // M10-23 Hapus Evaluasi MPASI: Non-Ahli Gizi ditolak, Petugas Gizi ditugaskan & Koordinator Gizi berhasil
  test('M10-23 Hapus Evaluasi MPASI: Non-Ahli Gizi ditolak, Petugas Gizi ditugaskan & Koordinator Gizi berhasil', async ({ request }) => {
    // Kader, Bidan, Nakes DITOLAK
    for (const token of [kaderToken, bidanToken, nakesToken]) {
      const res = await request.delete(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiDelPgId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(res.status()).toBe(403);
      const body = await res.json();
      expect(body.message).toContain('Hak menghapus rekam medis MPASI secara permanen HANYA dimiliki oleh Ahli Gizi');
    }

    // Petugas Gizi Assigned BERHASIL
    const resPg = await request.delete(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiDelPgId}`, {
      headers: { Authorization: `Bearer ${pgAssignedToken}` }
    });
    expect(resPg.status()).toBe(200);
    const bodyPg = await resPg.json();
    expect(bodyPg.status).toBe('success');

    // Koordinator Gizi BERHASIL
    const resKg = await request.delete(`http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/${evaluasiDelKgId}`, {
      headers: { Authorization: `Bearer ${kgToken}` }
    });
    expect(resKg.status()).toBe(200);
    const bodyKg = await resKg.json();
    expect(bodyKg.status).toBe('success');
  });

  // M10-24 Pembuatan evaluasi MPASI gagal jika field wajib tidak diisi
  test('M10-24 Pembuatan evaluasi MPASI gagal jika field wajib tidak diisi', async ({ request }) => {
    const res = await request.post('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: {}
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors?.balita_id).toBeDefined();
    expect(body.errors?.jadwal_mpasi_id).toBeDefined();
    expect(body.errors?.tanggal_monitoring).toBeDefined();
  });

  // M10-25 Update evaluasi MPASI gagal jika ID evaluasi tidak ditemukan
  test('M10-25 Update evaluasi MPASI gagal jika ID evaluasi tidak ditemukan', async ({ request }) => {
    const res = await request.put('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/999999', {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: {
        tanggal_monitoring: getToday(),
        asi: true
      }
    });
    expect(res.status()).toBe(404);
  });

  // M10-26 Hapus evaluasi MPASI gagal jika ID evaluasi tidak ditemukan
  test('M10-26 Hapus evaluasi MPASI gagal jika ID evaluasi tidak ditemukan', async ({ request }) => {
    const res = await request.delete('http://api-posyandu-ilp.test/api/v1/monitoring-mpasi/999999', {
      headers: { Authorization: `Bearer ${kgToken}` }
    });
    expect(res.status()).toBe(404);
  });

});
