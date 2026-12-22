import { test, expect } from '@playwright/test';
import { API_HOST, loginFixture } from './helpers/e2e';
import { siapkanPelayanan } from './helpers/pelayanan';

test.describe('Modul 7: Pelayanan Kunjungan Balita (Siklus Lengkap & Sweeping)', () => {

  // =========================================================================
  // 1. LANGKAH 1: PENDAFTARAN (CHECK-IN)
  // =========================================================================

  test('M7-03 Check-in Balita gagal jika sesi Posyandu belum dibuka oleh Bidan', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita', false);
    const { kaderUsername } = pelayanan;
    const sasaranId = await pelayanan.buatSasaran();

    const token = await loginFixture(request, kaderUsername);
    const res = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Sesi Posyandu belum dibuka');
  });

  test('M7-01 Kader berhasil melakukan check-in Balita (Langkah 1) ke antrean Meja 2', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const sasaranId = await pelayanan.buatSasaran();

    // Kader check-in Balita Normal
    const token = await loginFixture(request, kaderUsername);
    const res = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('Kehadiran balita berhasil dicatat');
    expect(body.data.status_pelayanan).toBe('antri_meja_2');
    expect(body.data.jenis_kunjungan).toBe('posyandu');
  });

  test('M7-02 Role selain Kader ditolak melakukan check-in Balita', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername, nakesUsername } = pelayanan;
    const sasaranId = await pelayanan.buatSasaran();

    const bToken = await loginFixture(request, bidanUsername);
    let res = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(403);

    const nToken = await loginFixture(request, nakesUsername);
    res = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(403);
  });

  test('M7-04 Check-in Balita gagal jika sudah melakukan check-in pada sesi hari yang sama', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const sasaranId = await pelayanan.buatSasaran();
    await pelayanan.checkIn(sasaranId);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: sasaranId }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('sudah tercatat hadir di sesi ini');
  });

  test('M7-05 Kader gagal check-in Balita dari Posyandu lain (Tenant scoping)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const posyanduLain = await siapkanPelayanan(request, 'balita', false);
    const sasaranId = await posyanduLain.buatSasaran();

    const token = await loginFixture(request, kaderUsername);
    const res = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: sasaranId }
    });
    expect([403, 404]).toContain(res.status());
  });

  test('M7-06 Check-in Balita gagal jika ID sasaran tidak valid atau kosong', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;

    const token = await loginFixture(request, kaderUsername);
    let res = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { id: 999999 }
    });
    expect(res.status()).toBe(422);

    res = await request.post(`${API_HOST}/api/v1/kunjungan/balita/check-in`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  // =========================================================================
  // 2. PEMBATALAN CHECK-IN (MEJA 2)
  // =========================================================================

  test('M7-09 Role selain Kader ditolak membatalkan kunjungan Balita', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const bToken = await loginFixture(request, bidanUsername);
    let res = await request.delete(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}`, {
      headers: { Authorization: `Bearer ${bToken}` }
    });
    expect(res.status()).toBe(403);
  });

  test('M7-07 Kader berhasil membatalkan check-in Balita yang masih di Meja 2', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.delete(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}`, {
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
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { adminToken } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const kpsToken = await loginFixture(request, 'kepala_puskesmas');
    let res = await request.get(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}`, {
      headers: { Authorization: `Bearer ${kpsToken}` }
    });
    expect(res.status()).toBe(200);
    let body = await res.json();
    expect(body.data.id).toBe(kunjunganId);
    expect(body.data.balita).toBeDefined();

    res = await request.get(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res.status()).toBe(200);
  });

  // =========================================================================
  // 4. LANGKAH 2: PENIMBANGAN & PENGUKURAN (UKUR)
  // =========================================================================

  test('M7-12 Langkah 2 Balita gagal jika field wajib (berat/tinggi/cara_ukur) kosong', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5 } // tinggi & cara_ukur missing
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors).toBeDefined();
  });

  test('M7-13 Langkah 2 Balita gagal jika nilai berat di luar rentang valid (0.5 - 35 kg)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    let res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 0.2, tinggi: 75.0, cara_ukur: 'berdiri' } // < 0.5 kg
    });
    expect(res.status()).toBe(422);

    res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 40.0, tinggi: 75.0, cara_ukur: 'berdiri' } // > 35 kg
    });
    expect(res.status()).toBe(422);
  });

  test('M7-31 Langkah 2 Balita validasi cara ukur hanya menerima enum berdiri atau terlentang', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5, tinggi: 75.0, cara_ukur: 'duduk' } // invalid enum
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors.cara_ukur).toBeDefined();
  });

  test('M7-32 Langkah 2 Balita validasi pitting_edema hanya menerima nilai 1 s.d. 4', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5, tinggi: 75.0, cara_ukur: 'berdiri', pitting_edema: 5 } // out of range
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.errors.pitting_edema).toBeDefined();
  });

  test('M7-14 Bidan ditolak mengisi Langkah 2 Balita saat sesi Posyandu live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5, tinggi: 75.0, cara_ukur: 'berdiri' }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 2 hanya boleh dilakukan oleh Kader');
  });

  test('M7-15 Role non-operasional (Kepala Puskesmas) ditolak mengisi Langkah 2 Balita', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, 'kepala_puskesmas');
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 10.5, tinggi: 75.0, cara_ukur: 'berdiri' }
    });
    expect(res.status()).toBe(403);
  });

  test('M7-11 Kader berhasil mengisi Langkah 2 Balita (BB, TB, Cara Ukur, LiLA, LiKa)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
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
  });

  test('M7-08 Kader gagal membatalkan check-in Balita yang sudah melewati Langkah 2', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 3);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.delete(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}`, {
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
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran());

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 2');
  });

  test('M7-17 Bidan ditolak mengisi Langkah 3 Balita saat sesi Posyandu live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 3);

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 3 hanya boleh dilakukan oleh Kader');
  });

  test('M7-18 Kader berhasil mengisi Langkah 3 Balita (Catat KIA, antri_meja_3 -> antri_meja_4)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 3);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/catat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status_pelayanan).toBe('antri_meja_4');
    expect(body.data.kader_pencatat_id).toBeDefined();
  });

  // =========================================================================
  // 6. LANGKAH 4: TINDAKAN MEDIS & IMUNISASI (TINDAKAN)
  // =========================================================================

  test('M7-19 Kader ditolak mengisi Langkah 4 Balita saat sesi Posyandu live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 4);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { vit_a: true, imunisasi: false, checklist_perkembangan_lengkap: false, rujuk: false }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Bidan atau Tenaga Kesehatan');
  });

  test('M7-20 Langkah 4 Balita gagal jika kunjungan belum melewati Langkah 3', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 3);

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { vit_a: true, imunisasi: false, checklist_perkembangan_lengkap: false, rujuk: false }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 3');
  });

  test('M7-33 Nakes tidak ditugaskan ditolak mengisi Langkah 4 Balita saat sesi live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { nakesUsername } = pelayanan;
    const posyanduLain = await siapkanPelayanan(request, 'balita');
    const kunjunganId = await posyanduLain.checkIn(await posyanduLain.buatSasaran(), 4);

    // Nakes A tidak ditugaskan di Posyandu B
    const token = await loginFixture(request, nakesUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/tindakan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { vit_a: true, imunisasi: false, checklist_perkembangan_lengkap: false, rujuk: false }
    });
    expect(res.status()).toBe(403);
  });

  test('M7-21 Bidan berhasil mengisi Langkah 4 Balita saat sesi live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 4);

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/tindakan`, {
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
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { nakesUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 4);

    const token = await loginFixture(request, nakesUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/tindakan`, {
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
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 4);

    const token = await loginFixture(request, kaderUsername);
    // asi_eksklusif false: anak ini > 24 bulan, nilai "ya" ditolak aturan umur sebelum aturan urutan.
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { asi_eksklusif: false, mt_pangan_lokal: false, mbg: false, kelas_ibu_balita: false, edukasi: true }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('Langkah 4');
  });

  test('M7-24 Bidan ditolak mengisi Langkah 5 Balita saat sesi Posyandu live hari H', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 5);

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { asi_eksklusif: false, mt_pangan_lokal: false, mbg: false, kelas_ibu_balita: false, edukasi: true }
    });
    expect(res.status()).toBe(403);
    const body = await res.json();
    expect(body.message).toContain('Langkah 5 hanya boleh dilakukan oleh Kader');
  });

  // Balita spec ini berumur ~45 bulan: ASI eksklusif hanya untuk usia <= 24 bulan (aturan umur BE).
  test('M7-25 Kader berhasil mengisi Langkah 5 Balita dan menuntaskan kunjungan (antri_meja_5 -> selesai)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 5);

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/edukasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        asi_eksklusif: false,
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
  });

  // =========================================================================
  // 8. REVISI HISTORIS (DATA LAMPAU / BUKAN HARI INI)
  // =========================================================================

  test('M7-26 Bidan berhasil merevisi data Langkah 2 kunjungan Balita historis', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 'selesai');
    await pelayanan.tutupSesi();
    pelayanan.jadikanHistoris();

    const token = await loginFixture(request, bidanUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { berat: 11.0, tinggi: 79.0, cara_ukur: 'berdiri' }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.berat).toBe(11);
  });

  test('M7-27 Kader ditolak merevisi data kunjungan Balita historis (data terkunci)', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 'selesai');
    await pelayanan.tutupSesi();
    pelayanan.jadikanHistoris();

    const token = await loginFixture(request, kaderUsername);
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/ukur`, {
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
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { kaderUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 'selesai');

    const token = await loginFixture(request, kaderUsername);
    // kunjunganId sudah berstatus 'selesai'
    const res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.message).toContain('bukan mangkir');
  });

  test('M7-29 Seluruh role operasional (Bidan, Kader, Nakes) berhasil memulai Sweeping Balita mangkir', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername, kaderUsername, nakesUsername } = pelayanan;
    const [kunjunganA, kunjunganB, kunjunganC] = await pelayanan.siapkanMangkir(3);

    const bToken = await loginFixture(request, bidanUsername);

    // 1. Bidan memulai sweeping pada kunjunganA
    let res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganA}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${bToken}` }
    });
    expect(res.status()).toBe(200);
    let body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 2. Kader memulai sweeping pada kunjunganB
    const kToken = await loginFixture(request, kaderUsername);
    res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganB}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${kToken}` }
    });
    expect(res.status()).toBe(200);
    body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');

    // 3. Nakes memulai sweeping pada kunjunganC
    const nToken = await loginFixture(request, nakesUsername);
    res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganC}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${nToken}` }
    });
    expect(res.status()).toBe(200);
    body = await res.json();
    expect(body.data.jenis_kunjungan).toBe('kunjungan_rumah');
  });

  test('M7-30 Saat mode Sweeping, aturan urutan meja dilonggarkan dan seluruh role operasional (Kader, Bidan, Nakes) dapat mengisi semua langkah', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername, kaderUsername, nakesUsername } = pelayanan;
    const [kunjunganA, kunjunganB, kunjunganC] = await pelayanan.siapkanMangkir(3);
    await pelayanan.mulaiSweeping(kunjunganA);
    await pelayanan.mulaiSweeping(kunjunganB);
    await pelayanan.mulaiSweeping(kunjunganC);

    const kToken = await loginFixture(request, kaderUsername);
    const bToken = await loginFixture(request, bidanUsername);
    const nToken = await loginFixture(request, nakesUsername);

    // Bidan mengisi Langkah 2 pada kunjunganB
    let res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganB}/ukur`, {
      headers: { Authorization: `Bearer ${bToken}` },
      data: { berat: 10.0, tinggi: 76.0, cara_ukur: 'terlentang' }
    });
    expect(res.status()).toBe(200);

    // Kader langsung mengisi Langkah 4 (Tindakan) pada kunjunganA tanpa terhambat urutan
    res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganA}/tindakan`, {
      headers: { Authorization: `Bearer ${kToken}` },
      data: { vit_a: true, imunisasi: false, checklist_perkembangan_lengkap: false, rujuk: false }
    });
    expect(res.status()).toBe(200);

    // Nakes langsung mengisi Langkah 5 (Edukasi) pada kunjunganC
    res = await request.put(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganC}/edukasi`, {
      headers: { Authorization: `Bearer ${nToken}` },
      data: { asi_eksklusif: false, mt_pangan_lokal: false, mbg: false, kelas_ibu_balita: false, edukasi: true }
    });
    expect(res.status()).toBe(200);
  });

  // =========================================================================
  // 10. DETAIL LENGKAP & RELASI
  // =========================================================================

  test('M7-34 Detail kunjungan Balita memuat relasi lengkap balita, jadwal, dan riwayat petugas per meja', async ({ request }) => {
    const pelayanan = await siapkanPelayanan(request, 'balita');
    const { bidanUsername } = pelayanan;
    const kunjunganId = await pelayanan.checkIn(await pelayanan.buatSasaran(), 'selesai');

    const token = await loginFixture(request, bidanUsername);
    const res = await request.get(`${API_HOST}/api/v1/kunjungan/balita/${kunjunganId}`, {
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
