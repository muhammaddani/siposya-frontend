import { test, expect, type APIRequestContext } from '@playwright/test';
import { API_HOST, fixtureData, nikFixture, tanggalRelatif } from './helpers/e2e';

const NIK_BARU = nikFixture();
const NIK_MUTASI = nikFixture();
const NIK_UJI_BIDAN = nikFixture();
const NIK_UJI_KADER = nikFixture();
const NIK_UJI_INVALID = nikFixture();
const NIK_IBU_AUTOCLOSE = nikFixture();
const NIK_ANAK_AUTOCLOSE = nikFixture();

test.describe('Modul 3: Sasaran - Balita (API Testing)', () => {

  async function getToken(req: any, username: string, password = 'password123') {
    const response = await req.post(`${API_HOST}/api/v1/auth/login`, {
      data: { username, password }
    });
    if (!response.ok()) throw new Error(`Login failed for ${username}`);
    const body = await response.json();
    return body.data.access_token;
  }

  const validPayload = {
    anak_ke: 1,
    tgl_lahir: tanggalRelatif(-1017),
    jenis_kelamin: 'L',
    usia_hamil: 38,
    berat_lahir: 3.0,
    panjang_lahir: 50.0,
    lingkar_kepala_lahir: 34.0,
    punya_buku_kia: 1,
    kia_bayi_kecil: 0,
    imd: 1,
    nama_ortu: 'Ibu M3 Testing',
    nik_ortu: '1301021234567899',
    alamat_lengkap: 'Jl. Melati No. 12',
    nagari_id: 1,
    posyandu_id: 1
  };

  async function buatBalita(request: APIRequestContext, token: string, pindah = false) {
    const nik = nikFixture();
    const { id } = await fixtureData(request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik, nama_anak: `Balita Fixture ${nik}` },
    }));
    if (pindah) {
      await fixtureData(request.delete(`${API_HOST}/api/v1/sasaran/balita/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { alasan_hapus: 'pindah' },
      }));
    }
    return { id, nik };
  }

  test('M3-01 Cek NIK Balita — NIK belum terdaftar', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.get(`${API_HOST}/api/v1/sasaran/check-nik/${NIK_BARU}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.is_exists).toBe(false);
  });

  test('M3-02 Cek NIK — NIK sudah terdaftar sebagai Balita aktif', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const listRes = await request.get(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const listBody = await listRes.json();
    const nikAdaGlobal = listBody.data.data[0].nik;

    const res = await request.get(`${API_HOST}/api/v1/sasaran/check-nik/${nikAdaGlobal}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.is_exists).toBe(true);
    expect(body.data.tipe_sasaran).toBe('balita');
    expect(body.data.status).toBe('aktif');
  });

  test('M3-03 Cek NIK — NIK terdaftar Balita yang sudah pindah (soft-deleted)', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    const createRes = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: { ...validPayload, nik: NIK_MUTASI, nama_anak: 'Balita Mutasi M3' }
    });
    const created = await createRes.json();
    
    // Alasan hapus wajib (BE 46f211e); balita ini pindah posyandu.
    const hapusRes = await request.delete(`${API_HOST}/api/v1/sasaran/balita/${created.data.id}`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: { alasan_hapus: 'pindah' }
    });
    expect(hapusRes.status()).toBe(200);

    const tokenKader = await getToken(request, 'kader_1_1');
    const cekRes = await request.get(`${API_HOST}/api/v1/sasaran/check-nik/${NIK_MUTASI}`, {
      headers: { Authorization: `Bearer ${tokenKader}` }
    });
    expect(cekRes.status()).toBe(200);
    const body = await cekRes.json();
    expect(body.data.is_exists).toBe(true);
    expect(body.data.status).toBe('soft_deleted');
  });

  test('M3-04 Cek NIK ditolak untuk role selain Bidan & Kader', async ({ request }) => {
    const tokenAdmin = await getToken(request, 'admin'); 
    const res = await request.get(`${API_HOST}/api/v1/sasaran/check-nik/${NIK_BARU}`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` }
    });
    expect(res.status()).toBe(403);
  });

  test('M3-05 Cek NIK gagal jika format NIK tidak 16 digit', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.get(`${API_HOST}/api/v1/sasaran/check-nik/123`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(400);
  });

  test('M3-06 Kader/Bidan melihat daftar Balita — hanya tampil milik Posyandu sendiri', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.get(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    const allSamePosyandu = body.data.data.every((b: any) => b.posyandu_id === 1 || String(b.posyandu_id) === "1");
    expect(allSamePosyandu).toBe(true);
  });

  test('M3-07 Role global melihat semua Balita lintas Posyandu', async ({ request }) => {
    const token = await getToken(request, 'kepala_puskesmas');
    const res = await request.get(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.data.length).toBeGreaterThan(0);
  });

  test('M3-08 Bidan berhasil mendaftarkan Balita baru di Posyandunya', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik: NIK_UJI_BIDAN, nama_anak: 'Balita Bidan M3' }
    });
    expect(res.status()).toBe(201);
  });

  test('M3-09 Bidan gagal mendaftarkan Balita di Posyandu lain', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik: NIK_UJI_INVALID, nama_anak: 'Balita Invalid', posyandu_id: 2 } // Posyandu 2 bukan milik bidan_1
    });
    expect(res.status()).toBe(422);
  });

  test('M3-10 Kader berhasil mendaftarkan Balita di Posyandunga sendiri', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik: NIK_UJI_KADER, nama_anak: 'Balita Kader M3' }
    });
    expect(res.status()).toBe(201);
  });

  test('M3-11 Pendaftaran Balita gagal jika NIK sudah dipakai', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { nik } = await buatBalita(request, token);
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik, nama_anak: 'Balita Duplikat' }
    });
    expect(res.status()).toBe(422);
  });

  test('M3-12 Pendaftaran Balita gagal jika field wajib kosong', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  test('M3-13 Semua role dapat melihat detail Balita', async ({ request }) => {
    const token = await getToken(request, 'nakes_1');
    const { id } = await buatBalita(request, await getToken(request, 'bidan_1'));
    const res = await request.get(`${API_HOST}/api/v1/sasaran/balita/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M3-14 Bidan berhasil mengupdate data Balita', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { id } = await buatBalita(request, token);
    const getRes = await request.get(`${API_HOST}/api/v1/sasaran/balita/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const { data: balita } = await getRes.json();
    
    const payload = { 
      ...balita, 
      nama_anak: balita.nama_anak + ' Edit Bidan',
      anak_ke: balita.anak_ke ?? 1,
      tgl_lahir: balita.tgl_lahir,
      jenis_kelamin: balita.jenis_kelamin,
      usia_hamil: balita.usia_hamil ?? 38,
      punya_buku_kia: balita.punya_buku_kia ? 1 : 0,
      kia_bayi_kecil: balita.kia_bayi_kecil ? 1 : 0,
      imd: balita.imd ? 1 : 0,
      nama_ortu: balita.nama_ortu ?? 'Ibu',
      nik_ortu: balita.nik_ortu ?? '1301000000000099',
      alamat_lengkap: balita.alamat_lengkap ?? 'Alamat',
      nagari_id: balita.nagari_id ?? 1,
      posyandu_id: balita.posyandu_id
    };
    
    const putRes = await request.put(`${API_HOST}/api/v1/sasaran/balita/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: payload
    });
    expect(putRes.status()).toBe(200);
  });

  test('M3-15 Kader berhasil mengupdate data Balita', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const { id } = await buatBalita(request, await getToken(request, 'bidan_1'));
    const getRes = await request.get(`${API_HOST}/api/v1/sasaran/balita/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const { data: balita } = await getRes.json();
    
    const payload = { 
      ...balita, 
      nama_ortu: (balita.nama_ortu ?? 'Ibu') + ' Edit Kader',
      anak_ke: balita.anak_ke ?? 1,
      tgl_lahir: balita.tgl_lahir,
      jenis_kelamin: balita.jenis_kelamin,
      usia_hamil: balita.usia_hamil ?? 38,
      punya_buku_kia: balita.punya_buku_kia ? 1 : 0,
      kia_bayi_kecil: balita.kia_bayi_kecil ? 1 : 0,
      imd: balita.imd ? 1 : 0,
      nik_ortu: balita.nik_ortu ?? '1301000000000099',
      alamat_lengkap: balita.alamat_lengkap ?? 'Alamat',
      nagari_id: balita.nagari_id ?? 1,
      posyandu_id: balita.posyandu_id
    };
    
    const putRes = await request.put(`${API_HOST}/api/v1/sasaran/balita/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: payload
    });
    expect(putRes.status()).toBe(200);
  });

  test('M3-16 Bidan berhasil menghapus (soft delete) Balita', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    // Buat balita khusus untuk dihapus agar tidak merusak balita utama
    const nikKhusus = nikFixture();
    const crRes = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik: nikKhusus, nama_anak: 'Balita Target Hapus' }
    });
    const crBody = await crRes.json();
    const targetHapusId = crBody.data.id;

    const res = await request.delete(`${API_HOST}/api/v1/sasaran/balita/${targetHapusId}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { alasan_hapus: 'lainnya' }
    });
    expect(res.status()).toBe(200);
  });

  test('M3-17 Kader ditolak menghapus Balita', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const { id } = await buatBalita(request, await getToken(request, 'bidan_1'));
    const res = await request.delete(`${API_HOST}/api/v1/sasaran/balita/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(403);
  });

  test('M3-18 Semua role dapat melihat riwayat kunjungan Balita', async ({ request }) => {
    const token = await getToken(request, 'gizi_1');
    const res = await request.get(`${API_HOST}/api/v1/sasaran/balita/1/riwayat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M3-19 Bidan berhasil merestore & mutasi Balita pindah Posyandu', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { nik } = await buatBalita(request, token, true);
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita/restore-mutasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { nik, posyandu_id: 1 }
    });
    expect(res.status()).toBe(200);
  });

  test('M3-20 Restore Balita gagal jika NIK tidak ditemukan', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita/restore-mutasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { nik: '9999999999999999', posyandu_id: 1 }
    });
    expect(res.status()).toBe(404);
  });

  test('M3-21 Pendaftaran Balita gagal jika tanggal lahir di masa depan', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const besok = new Date();
    besok.setDate(besok.getDate() + 2);
    const tglMasaDepan = besok.toISOString().slice(0, 10);

    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik: nikFixture(), tgl_lahir: tglMasaDepan }
    });
    expect(res.status()).toBe(422);
  });

  test('M3-22 Pendaftaran Balita gagal jika usia melebihi 60 bulan (bukan balita)', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const enamTahunLalu = tanggalRelatif(-2843);

    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik: nikFixture(), tgl_lahir: enamTahunLalu }
    });
    expect(res.status()).toBe(422);
  });

  test('M3-23 Pendaftaran Balita gagal jika usia kehamilan saat lahir di luar batas fisiologis', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik: nikFixture(), usia_hamil: 15 }
    });
    expect(res.status()).toBe(422);
  });

  test('M3-24 Pendaftaran Balita gagal jika berat lahir di luar rentang fisiologis (0.5-10.0 kg)', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validPayload, nik: nikFixture(), berat_lahir: 0.2 }
    });
    expect(res.status()).toBe(422);
  });

  test('M3-25 Pendaftaran Balita dengan NIK ibu otomatis menutup kehamilan aktif ibu (Auto-Close ILP)', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    
    // 1. Daftarkan Bumil dengan kehamilan aktif dan data lengkap
    const bumilRes = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: {
        nik: NIK_IBU_AUTOCLOSE,
        nama_ibu: 'Ny. Ibu AutoClose',
        tanggal_lahir: '1996-01-01',
        kehamilan_ke: 1,
        hpht_pendaftaran: tanggalRelatif(-166),
        berat_badan_sebelum_hamil: 55.0,
        tinggi_badan: 160.0,
        lila_baseline: 25.0,
        kepemilikan_buku_kia: 1,
        alamat_lengkap: 'Jl. Merpati',
        nagari_id: 1,
        posyandu_id: 1
      }
    });
    expect(bumilRes.status()).toBe(201);
    const bumilData = await bumilRes.json();
    const bumilId = bumilData.data.id;

    // 2. Daftarkan Balita baru dengan nik_ortu yang sama dengan NIK bumil
    const balitaRes = await request.post(`${API_HOST}/api/v1/sasaran/balita`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: {
        ...validPayload,
        nik: NIK_ANAK_AUTOCLOSE,
        nama_anak: 'Bayi Lahir AutoClose',
        nik_ortu: NIK_IBU_AUTOCLOSE,
        tgl_lahir: tanggalRelatif(-13)
      }
    });
    expect(balitaRes.status()).toBe(201);

    // 3. Periksa kembali detail Bumil — kehamilan aktif harus otomatis selesai
    const detailBumilRes = await request.get(`${API_HOST}/api/v1/sasaran/bumil/${bumilId}`, {
      headers: { Authorization: `Bearer ${tokenBidan}` }
    });
    expect(detailBumilRes.status()).toBe(200);
    const detailBumil = await detailBumilRes.json();
    
    // Kehamilan aktif sudah null (tertutup otomatis oleh sistem)
    expect(detailBumil.data.kehamilan_aktif).toBeNull();
  });

  test('M3-26 Restore Balita gagal jika sasaran masih berstatus aktif (bukan soft-deleted)', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    const { nik } = await buatBalita(request, tokenBidan);
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita/restore-mutasi`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: { nik, posyandu_id: 1 }
    });
    expect(res.status()).toBe(404);
  });

  test('M3-27 Restore Balita ditolak jika Bidan mencoba memindahkan ke Posyandu di luar wilayah kerjanya', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    const { nik } = await buatBalita(request, tokenBidan, true);
    // Posyandu 2 ada di database, tetapi Bidan 1 hanya bertugas di Posyandu 1
    const res = await request.post(`${API_HOST}/api/v1/sasaran/balita/restore-mutasi`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: { nik, posyandu_id: 2 }
    });
    expect(res.status()).toBe(403);
  });

  test('M3-28 Role non-operasional ditolak mengupdate Balita dan role non-bidan ditolak menghapus', async ({ request }) => {
    const tokenNakes = await getToken(request, 'nakes_1');
    const updateRes = await request.put(`${API_HOST}/api/v1/sasaran/balita/1`, {
      headers: { Authorization: `Bearer ${tokenNakes}` },
      data: { ...validPayload, nama_anak: 'Nakes Edit Ditolak' }
    });
    expect(updateRes.status()).toBe(403);

    const tokenAdmin = await getToken(request, 'admin');
    const deleteRes = await request.delete(`${API_HOST}/api/v1/sasaran/balita/1`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` }
    });
    expect(deleteRes.status()).toBe(403);
  });

});
