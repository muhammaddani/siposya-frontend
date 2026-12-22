import { test, expect } from '@playwright/test';
import { API_HOST, loginFixture } from './helpers/e2e';
import { siapkanPelayanan } from './helpers/pelayanan';

test.describe('Modul 9: Pelayanan Kunjungan Nifas (Siklus Lengkap & Sweeping)', () => {

  // =========================================================================
  // 1. LANGKAH 1: PENDAFTARAN (CHECK-IN)
  // =========================================================================

  test('M9-03 Check-in Nifas gagal jika sesi Posyandu belum dibuka oleh Bidan', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas', false);
    const { kaderUsername } = pelayanan;
    const sasaranId = await pelayanan.buatSasaran();

    const token = await loginFixture(request, kaderUsername);
    const res = await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toMatch(/belum dibuka|sedang aktif/i);
  });

  test('M9-01 Kader berhasil melakukan check-in Ibu Nifas (Langkah 1) ke antrean Meja 2', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const sasaranId = await pelayanan.buatSasaran();

    // Kader check-in Ibu Nifas Normal
    const token = await loginFixture(request, kaderUsername);
    const res = await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('Kehadiran ibu nifas berhasil dicatat');
    expect(body.data.status_pelayanan).toBe('antri_meja_2');
    expect(body.data.jenis_kunjungan).toBe('posyandu');
  });

  test('M9-02 Role selain Kader ditolak melakukan check-in Nifas', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername, nakesUsername } = pelayanan;
    const sasaranId = await pelayanan.buatSasaran();

    const bToken = await loginFixture(request, bidanUsername);
    let res = await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(403);

    const nToken = await loginFixture(request, nakesUsername);
    res = await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(403);
  });

  test('M9-04 Check-in Nifas gagal jika Ibu belum memiliki catatan persalinan', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const sasaranId = await pelayanan.buatSasaran('belum-bersalin');

    const token = await loginFixture(request, kaderUsername);
    const res = await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('belum memiliki catatan persalinan');
  });

  test('M9-05 Check-in Nifas gagal jika sudah melakukan check-in pada sesi hari yang sama', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const sasaranId = await pelayanan.buatSasaran();
    await pelayanan.checkIn(sasaranId);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('sudah tercatat hadir di sesi ini');
  });

  test('M9-06 Kader gagal check-in Nifas dari Posyandu lain (Tenant scoping)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const posyanduLain = await siapkanPelayanan(request, 'nifas', false);
    const sasaranId = await posyanduLain.buatSasaran();

    const token = await loginFixture(request, kaderUsername);
    const res = await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: sasaranId }
    });
    expect([403, 404]).toContain(res.status());
  });

  test('M9-07 Check-in Nifas gagal jika ID sasaran tidak valid atau kosong', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;

    const token = await loginFixture(request, kaderUsername);
    let res = await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: 999999 }
    });
    expect(res.status()).toBe(422);

    res = await request.post(`${API_HOST}/api/v1/kunjungan/nifas/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  // =========================================================================
  // 2. PEMBATALAN CHECK-IN (MEJA 2)
  // =========================================================================

  test('M9-10 Role selain Kader ditolak membatalkan kunjungan Nifas', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const bToken = await loginFixture(request, bidanUsername);
    let res = await request.delete(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}`, {
      headers: { Authorization: `Bearer ${bToken}` }
    });
    expect(res.status()).toBe(403);
  });

  test('M9-08 Kader berhasil membatalkan check-in Nifas saat masih di Meja 2', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.delete(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}`, {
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
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { adminToken } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const kpsToken = await loginFixture(request, 'kepala_puskesmas');
    let res = await request.get(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(res.status()).toBe(200);
    let body = await res.json();
    expect(body.data.id).toBe(kunjunganId);
    expect(body.data.kehamilan).toBeDefined();

    res = await request.get(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res.status()).toBe(200);
  });

  // =========================================================================
  // 4. LANGKAH 2: PENIMBANGAN & PENGUKURAN (UKUR)
  // =========================================================================

  test('M9-13 Langkah 2 Nifas gagal jika field wajib (berat_badan/lila) tidak lengkap', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 55.0 } // tanpa lila
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors.lila).toBeDefined();
  });

  test('M9-14 Langkah 2 Nifas gagal jika nilai di luar rentang validasi (BB > 150 kg)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    let res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 200.0, lila: 26.0 } // BB > 150 kg
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors.berat_badan).toBeDefined();

    res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 25.0, lila: 26.0 } // BB < 30 kg
    });
    expect(res.status()).toBe(422);
  });

  test('M9-15 Bidan ditolak mengisi Langkah 2 Nifas saat sesi Posyandu live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 55.0, lila: 26.0 }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 2 hanya boleh dilakukan oleh Kader');
  });

  test('M9-16 Role non-operasional (Kepala Puskesmas / Admin) ditolak mengisi Langkah 2 Nifas', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, 'kepala_puskesmas');
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat_badan: 55.0, lila: 26.0 }
    });
    expect(res.status()).toBe(403);
  });

  test('M9-12 Kader berhasil mengisi Langkah 2 Nifas (Berat Badan & LiLA)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/ukur`, {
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
  });

  test('M9-09 Kader gagal membatalkan check-in Nifas jika pelayanan sudah berjalan di Meja 3 atau lebih', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 3);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.delete(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}`, {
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
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('belum melewati Langkah 2');
  });

  test('M9-18 Bidan ditolak mengisi Langkah 3 Nifas saat sesi Posyandu live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 3);

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 3 hanya boleh dilakukan oleh Kader');
  });

  test('M9-19 Kader berhasil mengisi Langkah 3 Nifas (Catat Buku KIA, antri_meja_3 -> antri_meja_4)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 3);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status_pelayanan).toBe('antri_meja_4');
    expect(body.data.kader_pencatat_id).toBeDefined();
  });

  // =========================================================================
  // 6. LANGKAH 4: PELAYANAN KESEHATAN (TINDAKAN MEDIS PNC)
  // =========================================================================

  test('M9-20 Kader ditolak mengisi Langkah 4 Nifas saat sesi Posyandu live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 4);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '120/80', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Bidan atau Tenaga Kesehatan');
  });

  test('M9-21 Langkah 4 Nifas gagal jika kunjungan belum melewati Langkah 3', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 3);

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '120/80', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 3');
  });

  test('M9-22 Langkah 4 Nifas gagal jika data wajib (tekanan_darah/pemberian_vit_a) kosong', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 4);

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toBeDefined();
  });

  test('M9-23 Bidan berhasil mengisi Langkah 4 Nifas saat sesi live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 4);

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '110/70', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.status_pelayanan).toBe('antri_meja_5');
    expect(body.data.nakes_tindakan_id).toBeDefined();
  });

  test('M9-24 Tenaga Kesehatan (Nakes) yang ditugaskan berhasil mengisi Langkah 4 Nifas', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { nakesUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 4);

    const token = await loginFixture(request, nakesUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/tindakan`, {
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
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 4);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: 'Penyuluhan Nifas', menyusui: true }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 4');
  });

  test('M9-26 Bidan ditolak mengisi Langkah 5 Nifas saat sesi Posyandu live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 5);

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { edukasi: 'Penyuluhan Nifas', menyusui: true }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 5 hanya boleh dilakukan oleh Kader');
  });

  test('M9-27 Langkah 5 Nifas gagal jika field wajib (edukasi/menyusui) tidak lengkap', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 5);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toBeDefined();
  });

  test('M9-28 Kader berhasil mengisi Langkah 5 Nifas — Edukasi Menyusui & KB Pasca-Salin (antri_meja_5 -> selesai)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 5);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/edukasi`, {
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
  });

  // =========================================================================
  // 8. REVISI HISTORIS (DATA LAMPAU / BUKAN HARI INI)
  // =========================================================================

  test('M9-29 Bidan berhasil merevisi data Langkah 4 kunjungan Nifas historis', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 'selesai');
    await pelayanan.tutupSesi();
    pelayanan.jadikanHistoris();

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { tekanan_darah: '125/82', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.tekanan_darah).toBe('125/82');
  });

  test('M9-30 Kader dan Nakes ditolak merevisi kunjungan Nifas historis (data terkunci)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername, nakesUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 'selesai');
    await pelayanan.tutupSesi();
    pelayanan.jadikanHistoris();

    const kToken = await loginFixture(request, kaderUsername);
    let res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { tekanan_darah: '120/80', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(403);
    let body = await res.json();
    expect(body.message).toContain('Hanya Bidan yang dapat merevisi riwayat lama');

    const nToken = await loginFixture(request, nakesUsername);
    res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { tekanan_darah: '120/80', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(403);
  });

  // =========================================================================
  // 9. SWEEPING / KUNJUNGAN RUMAH
  // =========================================================================

  test('M9-31 Memulai Sweeping Nifas gagal jika status kunjungan bukan mangkir', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 'selesai');

    const token = await loginFixture(request, kaderUsername);
    // kunjunganId sudah berstatus 'selesai'
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('bukan mangkir');
  });

  test('M9-32 Seluruh role operasional (Bidan, Kader, Nakes) berhasil memulai Sweeping Nifas mangkir', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername, kaderUsername, nakesUsername } = pelayanan;
    const [kunjunganA, kunjunganB, kunjunganC] = await pelayanan.siapkanMangkir(3);

    const bToken = await loginFixture(request, bidanUsername);

    // 1. Bidan memulai sweeping pada kunjunganA
    let res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganA}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${bToken}` }
    });
    expect(res.status()).toBe(200);
    let body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 2. Kader memulai sweeping pada kunjunganB
    const kToken = await loginFixture(request, kaderUsername);
    res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganB}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${kToken}` }
    });
    expect(res.status()).toBe(200);
    body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 3. Nakes memulai sweeping pada kunjunganC
    const nToken = await loginFixture(request, nakesUsername);
    res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganC}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${nToken}` }
    });
    expect(res.status()).toBe(200);
    body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');
  });

  test('M9-33 Saat mode Sweeping, aturan urutan meja dilonggarkan dan seluruh role operasional (Kader, Bidan, Nakes) dapat mengisi semua langkah', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername, kaderUsername, nakesUsername } = pelayanan;
    const [kunjunganA, kunjunganB, kunjunganC] = await pelayanan.siapkanMangkir(3);
    await pelayanan.mulaiSweeping(kunjunganA);
    await pelayanan.mulaiSweeping(kunjunganB);
    await pelayanan.mulaiSweeping(kunjunganC);

    const kToken = await loginFixture(request, kaderUsername);
    const bToken = await loginFixture(request, bidanUsername);
    const nToken = await loginFixture(request, nakesUsername);

    // Bidan mengisi Langkah 2 pada kunjunganB
    let res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganB}/ukur`, {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { berat_badan: 54.0, lila: 25.5 }
    });
    expect(res.status()).toBe(200);

    // Kader langsung mengisi Langkah 4 (Tindakan) pada kunjunganA tanpa hambatan urutan meja
    res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganA}/tindakan`, {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { tekanan_darah: '115/75', pemberian_vit_a: true }
    });
    expect(res.status()).toBe(200);

    // Nakes langsung mengisi Langkah 5 (Edukasi) pada kunjunganC
    res = await request.put(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganC}/edukasi`, {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { edukasi: 'Konseling gizi ibu menyusui dan vitamin saat sweeping', menyusui: true }
    });
    expect(res.status()).toBe(200);
  });

  // =========================================================================
  // 10. DETAIL LENGKAP & RELASI
  // =========================================================================

  test('M9-34 Detail kunjungan Nifas memuat relasi lengkap ibu, kehamilan/persalinan, dan petugas tiap meja', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'nifas');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 'selesai');

    const token = await loginFixture(request, bidanUsername);
    const res = await request.get(`${API_HOST}/api/v1/kunjungan/nifas/${kunjunganId}`, {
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
