import { test, expect, type APIRequestContext } from '@playwright/test';
import { API_HOST, fixtureData, kodeFixture, loginFixture, tanggalRelatif } from './helpers/e2e';

test.describe('Modul 5A: Jadwal — Sesi Posyandu Bulanan (API Testing)', () => {
  let posyanduId: number;
  let posyanduBId: number;
  let posyanduCId: number;
  let nakesId: number;
  let nakes2Id: number;
  let bidanUsername: string;
  let bidanBUsername: string;
  let kaderUsername: string;
  let nakesUsername1: string;
  let nakesUsername2: string;
  
  const getToday = () => tanggalRelatif(0);
  const getTomorrow = () => tanggalRelatif(1);

  const tanggalBulanDepan = (bulan: number) => {
    const hariIni = new Date(tanggalRelatif(0));
    return new Date(Date.UTC(hariIni.getUTCFullYear(), hariIni.getUTCMonth() + bulan, 10)).toISOString().slice(0, 10);
  };
  const getNextMonth = () => tanggalBulanDepan(1);
  const getTwoMonths = () => tanggalBulanDepan(2);

  test.beforeEach(async ({ request }) => {
    const adminToken = await loginFixture(request, 'admin');
    const ts = kodeFixture();
    
    // 1. Buat Posyandu Baru untuk isolasi pengujian
    let res = await request.post(`${API_HOST}/api/v1/master/posyandu`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { nama_posyandu: `Posyandu M5A A ${ts}`, alamat_lengkap: 'Alamat M5A A', nagari_id: 1 }
    });
    posyanduId = (await res.json()).data.id;

    res = await request.post(`${API_HOST}/api/v1/master/posyandu`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { nama_posyandu: `Posyandu M5A B ${ts}`, alamat_lengkap: 'Alamat M5A B', nagari_id: 1 }
    });
    posyanduBId = (await res.json()).data.id;

    res = await request.post(`${API_HOST}/api/v1/master/posyandu`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { nama_posyandu: `Posyandu M5A C ${ts}`, alamat_lengkap: 'Alamat M5A C', nagari_id: 1 }
    });
    posyanduCId = (await res.json()).data.id;

    // 2. Buat user Bidan A, Bidan B, Kader
    bidanUsername = `bdn_m5a_${ts}`;
    res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { username: bidanUsername, password: 'password123', nama_lengkap: `Bidan A ${ts}`, jenis_kelamin: 'P', role: 'bidan', posyandu_ids: [posyanduId] }
    });

    bidanBUsername = `bdnb_m5a_${ts}`;
    res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { username: bidanBUsername, password: 'password123', nama_lengkap: `Bidan B ${ts}`, jenis_kelamin: 'P', role: 'bidan', posyandu_ids: [posyanduBId] }
    });

    kaderUsername = `kdr_m5a_${ts}`;
    res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { username: kaderUsername, password: 'password123', nama_lengkap: `Kader ${ts}`, jenis_kelamin: 'P', role: 'kader', posyandu_ids: [posyanduId] }
    });

    // 3. Buat Nakes 1 dan Nakes 2
    nakesUsername1 = `nks1_m5a_${ts}`;
    nakesUsername2 = `nks2_m5a_${ts}`;
    
    res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { username: nakesUsername1, password: 'password123', nama_lengkap: `Nakes Satu ${ts}`, jenis_kelamin: 'P', role: 'nakes', posyandu_ids: [posyanduId] }
    });
    nakesId = (await res.json()).data.id;

    res = await request.post(`${API_HOST}/api/v1/master/user`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { username: nakesUsername2, password: 'password123', nama_lengkap: `Nakes Dua ${ts}`, jenis_kelamin: 'P', role: 'nakes', posyandu_ids: [posyanduBId] }
    });
    nakes2Id = (await res.json()).data.id;
  });

  async function siapkanJadwal(request: APIRequestContext, posyandu: number, tanggal: string, petugas: number[]) {
    const token = await loginFixture(request, 'koord_imunisasi');
    const { id } = await fixtureData(request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyandu, tanggal_sesi: tanggal, petugas },
    }));
    return id as number;
  }

  async function setujuiJadwal(request: APIRequestContext, id: number) {
    const token = await loginFixture(request, 'kepala_puskesmas');
    await fixtureData(request.patch(`${API_HOST}/api/v1/jadwal-posyandu/${id}/approve`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { status_acc: 'disetujui' },
    }));
  }

  async function jalankanSesi(request: APIRequestContext) {
    const id = await siapkanJadwal(request, posyanduId, getToday(), [nakesId]);
    await setujuiJadwal(request, id);
    const bidanToken = await loginFixture(request, bidanUsername);
    await fixtureData(request.post(`${API_HOST}/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { posyandu_id: posyanduId },
    }));
  }

  // M5A-01 Koordinator Imunisasi berhasil membuat jadwal baru (status_acc: menunggu)
  test('M5A-01 Koordinator Imunisasi berhasil membuat jadwal baru', async ({ request }) => {
    const token = await loginFixture(request, 'koord_imunisasi');
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId, tanggal_sesi: getNextMonth(), petugas: [nakesId] }
    });
    const body = await res.json();
    expect(res.status()).toBe(201);
    expect(body.success).toBe(true);
    expect(body.data.status_acc).toBe('menunggu');
  });

  // M5A-02 Role selain KI ditolak membuat jadwal
  test('M5A-02 Role selain KI ditolak membuat jadwal', async ({ request }) => {
    for (const username of [bidanUsername, kaderUsername, 'kepala_puskesmas']) {
      const token = await loginFixture(request, username);
      const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { posyandu_id: posyanduId, tanggal_sesi: getTwoMonths(), petugas: [nakesId] }
      });
      expect(res.status()).toBe(403);
    }
  });

  // M5A-03 Pembuatan jadwal gagal jika sudah ada jadwal di bulan yang sama
  test('M5A-03 Pembuatan jadwal gagal jika sudah ada jadwal di bulan yang sama', async ({ request }) => {
    await siapkanJadwal(request, posyanduId, getNextMonth(), [nakesId]);
    const token = await loginFixture(request, 'koord_imunisasi');
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId, tanggal_sesi: getNextMonth(), petugas: [nakesId] }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('sudah memiliki jadwal di bulan ini');
  });

  // M5A-04 Pembuatan jadwal gagal jika field wajib kosong
  test('M5A-04 Pembuatan jadwal gagal jika field wajib kosong', async ({ request }) => {
    const token = await loginFixture(request, 'koord_imunisasi');
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  // M5A-05 Pembuatan jadwal gagal jika tanggal sesi melebihi batas tahun depan
  test('M5A-05 Pembuatan jadwal gagal jika tanggal sesi melebihi batas tahun depan', async ({ request }) => {
    const token = await loginFixture(request, 'koord_imunisasi');
    const farFuture = `${new Date().getFullYear() + 2}-05-15`;
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduBId, tanggal_sesi: farFuture, petugas: [nakesId] }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Batas maksimal adalah tahun depan');
  });

  // M5A-06 Pembuatan jadwal gagal jika petugas Nakes mengalami bentrok jadwal di posyandu lain pada tanggal yang sama
  test('M5A-06 Pembuatan jadwal gagal jika petugas Nakes mengalami bentrok jadwal di posyandu lain pada tanggal yang sama', async ({ request }) => {
    await siapkanJadwal(request, posyanduId, getNextMonth(), [nakesId]);
    const token = await loginFixture(request, 'koord_imunisasi');
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduBId, tanggal_sesi: getNextMonth(), petugas: [nakesId] }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('sudah memiliki jadwal di posyandu lain pada tanggal tersebut');
  });

  // M5A-07 KI berhasil mengupdate jadwal yang masih menunggu
  test('M5A-07 KI berhasil mengupdate jadwal yang masih menunggu', async ({ request }) => {
    const jadwalNextMonthId = await siapkanJadwal(request, posyanduId, getNextMonth(), [nakesId]);
    const token = await loginFixture(request, 'koord_imunisasi');
    const d = new Date(getNextMonth());
    d.setUTCDate(d.getUTCDate() + 1);
    const newDate = d.toISOString().split('T')[0];
    
    const res = await request.put(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalNextMonthId}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId, tanggal_sesi: newDate, petugas: [nakesId] }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status_acc).toBe('menunggu');
  });

  // M5A-08 Update jadwal gagal jika memindahkan ke tanggal dengan Nakes yang bentrok
  test('M5A-08 Update jadwal gagal jika memindahkan ke tanggal dengan Nakes yang bentrok', async ({ request }) => {
    const jadwalNextMonthId = await siapkanJadwal(request, posyanduId, getNextMonth(), [nakesId]);
    const token = await loginFixture(request, 'koord_imunisasi');
    // Buat jadwal untuk posyanduBId di tanggal twoMonths dengan nakes2Id
    const resB = await request.post(`${API_HOST}/api/v1/jadwal-posyandu`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduBId, tanggal_sesi: getTwoMonths(), petugas: [nakes2Id] }
    });
    expect(resB.status()).toBe(201);
    const jadwalBId = (await resB.json()).data.id;

    // Coba update jadwalNextMonthId dengan menugaskan nakes2Id pada tanggal getTwoMonths()
    const resClash = await request.put(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalNextMonthId}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId, tanggal_sesi: getTwoMonths(), petugas: [nakes2Id] }
    });
    expect(resClash.status()).toBe(422);
    const bodyClash = await resClash.json();
    expect(bodyClash.message).toContain('sudah memiliki jadwal di posyandu lain');

    // Bersihkan jadwalBId
    await request.delete(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalBId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  });

  // M5A-10 KI berhasil menghapus jadwal yang masih menunggu
  test('M5A-10 KI berhasil menghapus jadwal yang masih menunggu', async ({ request }) => {
    const jadwalNextMonthId = await siapkanJadwal(request, posyanduId, getNextMonth(), [nakesId]);
    const token = await loginFixture(request, 'koord_imunisasi');
    const res = await request.delete(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalNextMonthId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  // M5A-13 Persetujuan jadwal gagal jika tanpa petugas yang ditugaskan
  test('M5A-13 Persetujuan jadwal gagal jika tanpa petugas Nakes yang ditugaskan', async ({ request }) => {
    const jadwalTanpaPetugasId = await siapkanJadwal(request, posyanduCId, getTwoMonths(), []);
    const token = await loginFixture(request, 'kepala_puskesmas');
    const res = await request.patch(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalTanpaPetugasId}/approve`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { status_acc: 'disetujui' }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Jadwal belum memiliki Petugas');
  });

  // M5A-16 Penolakan jadwal gagal jika alasan tidak diisi
  test('M5A-16 Penolakan jadwal gagal jika alasan tidak diisi', async ({ request }) => {
    const jadwalRejectedId = await siapkanJadwal(request, posyanduCId, getTwoMonths(), [nakesId]);
    const token = await loginFixture(request, 'kepala_puskesmas');
    const res = await request.patch(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalRejectedId}/approve`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { status_acc: 'ditolak' }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Alasan penolakan wajib diisi');
  });

  // M5A-15 Kepala Puskesmas berhasil menolak jadwal dengan alasan
  test('M5A-15 Kepala Puskesmas berhasil menolak jadwal posyandu dengan menyertakan alasan', async ({ request }) => {
    const jadwalRejectedId = await siapkanJadwal(request, posyanduCId, getTwoMonths(), [nakesId]);
    const token = await loginFixture(request, 'kepala_puskesmas');
    const res = await request.patch(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalRejectedId}/approve`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { status_acc: 'ditolak', alasan_penolakan: 'Tanggal pelaksanaan bentrok kegiatan dinas' }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_acc).toBe('ditolak');
    expect(body.data.alasan_penolakan).toBe('Tanggal pelaksanaan bentrok kegiatan dinas');
  });

  // M5A-17 Role selain KPS ditolak menyetujui jadwal
  test('M5A-17 Role selain KPS ditolak menyetujui jadwal', async ({ request }) => {
    const jadwalTodayId = await siapkanJadwal(request, posyanduId, getToday(), [nakesId]);
    for (const username of [bidanUsername, kaderUsername, 'koord_imunisasi', 'koord_gizi']) {
      const token = await loginFixture(request, username);
      const res = await request.patch(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalTodayId}/approve`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { status_acc: 'disetujui' }
      });
      expect(res.status()).toBe(403);
    }
  });

  // M5A-12 Kepala Puskesmas berhasil menyetujui jadwal posyandu dengan petugas
  test('M5A-12 Kepala Puskesmas berhasil menyetujui jadwal posyandu dengan petugas', async ({ request }) => {
    const jadwalTodayId = await siapkanJadwal(request, posyanduId, getToday(), [nakesId]);
    const token = await loginFixture(request, 'kepala_puskesmas');
    const res = await request.patch(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalTodayId}/approve`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { status_acc: 'disetujui' }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_acc).toBe('disetujui');
  });

  // M5A-09 KI gagal mengupdate jadwal yang sudah disetujui
  test('M5A-09 KI gagal mengupdate jadwal yang sudah disetujui', async ({ request }) => {
    const jadwalTodayId = await siapkanJadwal(request, posyanduId, getToday(), [nakesId]);
    await setujuiJadwal(request, jadwalTodayId);
    const token = await loginFixture(request, 'koord_imunisasi');
    const res = await request.put(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalTodayId}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId, tanggal_sesi: getToday(), petugas: [nakesId] }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Tidak dapat mengubah jadwal yang telah disetujui');
  });

  // M5A-11 KI gagal menghapus jadwal yang sudah disetujui
  test('M5A-11 KI gagal menghapus jadwal yang sudah disetujui', async ({ request }) => {
    const jadwalTodayId = await siapkanJadwal(request, posyanduId, getToday(), [nakesId]);
    await setujuiJadwal(request, jadwalTodayId);
    const token = await loginFixture(request, 'koord_imunisasi');
    const res = await request.delete(`${API_HOST}/api/v1/jadwal-posyandu/${jadwalTodayId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Tidak dapat menghapus jadwal yang telah disetujui');
  });

  // M5A-14 (persetujuan jadwal ganda per bulan) diuji di PHPUnit: JadwalPosyanduControllerTest::test_persetujuan_ditolak_jika_sudah_ada_jadwal_disetujui_di_bulan_yang_sama

  // M5A-19 Bidan gagal membuka sesi jika jadwal belum disetujui KPS
  test('M5A-19 Bidan gagal membuka sesi jika jadwal belum disetujui KPS', async ({ request }) => {
    await siapkanJadwal(request, posyanduBId, getToday(), [nakes2Id]);
    const token = await loginFixture(request, bidanBUsername);
    // Jadwal hari ini masih menunggu persetujuan.
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduBId }
    });
    expect(res.status()).toBe(403);
    expect((await res.json()).message).toContain('jadwal belum disetujui');
  });

  // M5A-20 Bidan ditolak membuka sesi di Posyandu luar wilayah tugasnya
  test('M5A-20 Bidan ditolak membuka sesi di Posyandu luar wilayah tugasnya', async ({ request }) => {
    const token = await loginFixture(request, bidanBUsername); // Bidan B bertugas di posyanduBId
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId } // Mencoba membuka sesi Posyandu A
    });
    expect(res.status()).toBe(422); // ErrorResponse bisnis logic ("Anda tidak memiliki akses ke Posyandu ini")
    const body = await res.json();
    expect(body.message).toContain('tidak memiliki akses');
  });

  // M5A-21 Bidan ditolak membuka sesi jika bukan pada tanggal pelaksanaan (hari H)
  test('M5A-21 Bidan ditolak membuka sesi jika bukan pada tanggal pelaksanaan (hari H)', async ({ request }) => {
    const jadwalBesokId = await siapkanJadwal(request, posyanduBId, getTomorrow(), [nakes2Id]);
    await setujuiJadwal(request, jadwalBesokId);

    // Bidan B mencoba membuka sesi posyanduBId hari ini (padahal jadwalnya besok)
    const token = await loginFixture(request, bidanBUsername);
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduBId }
    });
    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.message).toContain('Tidak ada jadwal Posyandu untuk hari ini');
  });

  // M5A-18 Bidan berhasil membuka sesi Posyandu hari H (status: aktif)
  test('M5A-18 Bidan berhasil membuka sesi Posyandu hari H', async ({ request }) => {
    const jadwalId = await siapkanJadwal(request, posyanduId, getToday(), [nakesId]);
    await setujuiJadwal(request, jadwalId);
    const token = await loginFixture(request, bidanUsername);
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status).toBe('aktif');
  });

  // M5A-22 Bidan ditolak membuka sesi jika sesi posyandu sudah dalam kondisi aktif (double start)
  test('M5A-22 Bidan ditolak membuka sesi jika sesi posyandu sudah dalam kondisi aktif', async ({ request }) => {
    await jalankanSesi(request);
    const token = await loginFixture(request, bidanUsername);
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId }
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.message).toContain('sudah aktif');
  });

  // M5A-27 Role selain Bidan ditolak membuka atau menutup sesi
  test('M5A-27 Role selain Bidan ditolak membuka atau menutup sesi', async ({ request }) => {
    await jalankanSesi(request);
    for (const username of [kaderUsername, nakesUsername1, 'admin', 'koord_imunisasi']) {
      const token = await loginFixture(request, username);
      const resStart = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/start`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { posyandu_id: posyanduId }
      });
      expect(resStart.status()).toBe(403);

      const resClose = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/close`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { posyandu_id: posyanduId }
      });
      expect(resClose.status()).toBe(403);
    }
  });

  async function siapkanAntrean(request: APIRequestContext) {
    await jalankanSesi(request);
    // Daftarkan Balita dan Check-In untuk simulasi antrean menggantung
    const kaderToken = await loginFixture(request, kaderUsername);
    let res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: {
        nik: '1301' + Math.floor(100000000000 + Math.random() * 900000000000).toString(),
        nama_anak: 'Balita Sesi M5A',
        anak_ke: 1,
        tgl_lahir: tanggalRelatif(-1382),
        jenis_kelamin: 'L',
        usia_hamil: 38,
        berat_lahir: 3.5,
        panjang_lahir: 50,
        lingkar_kepala_lahir: 34,
        punya_buku_kia: 1,
        kia_bayi_kecil: 0,
        imd: 1,
        nama_ortu: 'Ibu Sesi M5A',
        nik_ortu: '1301000000100000',
        alamat_lengkap: 'Alamat M5A',
        nagari_id: 1,
        posyandu_id: posyanduId
      }
    });
    const { id: balitaId } = await fixtureData(Promise.resolve(res));

    res = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: { id: balitaId }
    });
    const { id: kunjunganId } = await fixtureData(Promise.resolve(res));
    return { balitaId, kunjunganId };
  }

  // M5A-24 Penutupan sesi mengembalikan peringatan HTTP 409 jika terdapat antrean menggantung tanpa force
  test('M5A-24 Penutupan sesi mengembalikan peringatan HTTP 409 jika terdapat antrean menggantung tanpa force', async ({ request }) => {
    await siapkanAntrean(request);

    // Bidan mencoba menutup sesi tanpa force -> harus menghasilkan HTTP 409 Conflict
    const token = await loginFixture(request, bidanUsername);
    const resClose = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/close`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId }
    });
    expect(resClose.status()).toBe(409);
    const body = await resClose.json();
    expect(body.success).toBe(false);
    expect(body.active_visits).toBeGreaterThan(0);
    expect(body.message).toContain('sasaran yang masih menggantung');
  });

  // M5A-25 Bidan berhasil menutup paksa sesi dengan konfirmasi (force: true), otomatis mengalihkan menjadi mangkir
  test('M5A-25 Bidan berhasil menutup paksa sesi dengan konfirmasi (force: true)', async ({ request }) => {
    const { balitaId } = await siapkanAntrean(request);
    const token = await loginFixture(request, bidanUsername);
    const res = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/close`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId, force: true }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status).toBe('selesai');

    // Pastikan kunjungan balita otomatis beralih menjadi mangkir
    const resMangkir = await request.get(`${API_HOST}/api/v1/antrean/mangkir?posyandu_id=${posyanduId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(resMangkir.status()).toBe(200);
    const bodyMangkir = await resMangkir.json();
    const balitaMangkir = bodyMangkir.data.balita.find((b: any) => b.id === balitaId || b.balita_id === balitaId);
    expect(balitaMangkir).toBeDefined();
  });

  // M5A-26 Bidan berhasil membuka kembali (re-open) sesi yang telah selesai hari ini dan memulihkan status mangkir
  test('M5A-26 Bidan berhasil membuka kembali (re-open) sesi yang telah selesai hari ini dan memulihkan status mangkir', async ({ request }) => {
    const { kunjunganId } = await siapkanAntrean(request);
    const bidanToken = await loginFixture(request, bidanUsername);
    await fixtureData(request.post(`${API_HOST}/api/v1/jadwal-posyandu/close`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { posyandu_id: posyanduId, force: true }
    }));
    const detail = await fixtureData(request.get(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
    }));
    expect(detail.status_pelayanan).toBe('mangkir');
    const token = await loginFixture(request, bidanUsername);
    const resReopen = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId }
    });
    expect(resReopen.status()).toBe(200);
    const bodyReopen = await resReopen.json();
    expect(bodyReopen.data.status).toBe('aktif');
    const pulih = await fixtureData(request.get(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}`, {
      headers: { Authorization: `Bearer ${token}` },
    }));
    expect(pulih.status_pelayanan).toBe('antri_meja_2');

    // Tutup kembali secara bersih agar siap untuk siklus berikutnya
    const resClose = await request.post(`${API_HOST}/api/v1/jadwal-posyandu/close`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { posyandu_id: posyanduId, force: true }
    });
    expect(resClose.status()).toBe(200);
  });

  // M5A-23 (tutup sesi) diuji di PHPUnit: JadwalPosyanduControllerTest::test_bidan_can_close_sesi

  // M5A-28 Visibilitas jadwal terfilter sesuai peran: Nakes hanya melihat jadwal penugasan, Kader hanya melihat jadwal disetujui, Role Global melihat semua
  test('M5A-28 Visibilitas jadwal terfilter sesuai peran', async ({ request }) => {
    const jadwalTodayId = await siapkanJadwal(request, posyanduId, getToday(), [nakesId]);
    await setujuiJadwal(request, jadwalTodayId);
    // 1. Nakes 1 ditugaskan di jadwalTodayId -> harus melihatnya di /current
    const nakes1Token = await loginFixture(request, nakesUsername1);
    let res = await request.get(`${API_HOST}/api/v1/jadwal-posyandu/current`, {
      headers: { Authorization: `Bearer ${nakes1Token}` }
    });
    expect(res.status()).toBe(200);
    let data = (await res.json()).data;
    expect(data.some((j: any) => j.id === jadwalTodayId)).toBe(true);

    // 2. Nakes 2 tidak ditugaskan di jadwalTodayId -> tidak boleh melihatnya di /current
    const nakes2Token = await loginFixture(request, nakesUsername2);
    res = await request.get(`${API_HOST}/api/v1/jadwal-posyandu/current`, {
      headers: { Authorization: `Bearer ${nakes2Token}` }
    });
    expect(res.status()).toBe(200);
    data = (await res.json()).data;
    expect(data.some((j: any) => j.id === jadwalTodayId)).toBe(false);

    // 3. Kader hanya melihat jadwal disetujui di /jadwal-posyandu
    const kaderToken = await loginFixture(request, kaderUsername);
    res = await request.get(`${API_HOST}/api/v1/jadwal-posyandu`, {
      headers: { Authorization: `Bearer ${kaderToken}` }
    });
    expect(res.status()).toBe(200);
    data = (await res.json()).data;
    // Semua jadwal yang tampak oleh Kader harus disetujui
    expect(data.every((j: any) => j.status_acc === 'disetujui')).toBe(true);

    // 4. Role Global (KPS, KI, Admin) dapat melihat semua jadwal termasuk menunggu & ditolak
    const kpsToken = await loginFixture(request, 'kepala_puskesmas');
    res = await request.get(`${API_HOST}/api/v1/jadwal-posyandu`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(res.status()).toBe(200);
    data = (await res.json()).data;
    expect(data.some((j: any) => j.status_acc === 'ditolak')).toBe(true);
  });

});
