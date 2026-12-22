import { test, expect, type APIRequestContext } from '@playwright/test';
import { API_HOST, fixtureData, nikFixture, tanggalRelatif } from './helpers/e2e';

const NIK_BUMIL_BIDAN = nikFixture();
const NIK_BUMIL_KADER = nikFixture();
const NIK_BUMIL_INVALID = nikFixture();
const NIK_BUMIL_HAPUS = nikFixture();
const NIK_BUMIL_KEGUGURAN = nikFixture();

test.describe('Modul 4: Sasaran - Ibu Hamil (API Testing)', () => {

  async function getToken(req: any, username: string, password = 'password123') {
    const response = await req.post(`${API_HOST}/api/v1/auth/login`, {
      data: { username, password }
    });
    if (!response.ok()) throw new Error(`Login failed for ${username}`);
    const body = await response.json();
    return body.data.access_token;
  }

  const validBumilPayload = {
    nik: NIK_BUMIL_BIDAN,
    no_kk: '1302020000000002',
    nama_ibu: 'Ny. Testing M4',
    tanggal_lahir: '1995-08-17',
    kehamilan_ke: 1,
    jarak_tahun: 0,
    jarak_bulan: 0,
    berat_badan_sebelum_hamil: 55.5,
    tinggi_badan: 160.0,
    lila_baseline: 25.5,
    hpht_pendaftaran: tanggalRelatif(-74),
    kepemilikan_buku_kia: 1,
    nama_suami: 'Tn. Suami Testing',
    alamat_lengkap: 'Jl. Melati RT 01',
    nagari_id: 1,
    posyandu_id: 1
  };

  async function buatBumil(request: APIRequestContext, token: string, kehamilanKe = 1) {
    const nik = nikFixture();
    const { id } = await fixtureData(request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validBumilPayload, nik, nama_ibu: `Bumil Fixture ${nik}`, kehamilan_ke: kehamilanKe },
    }));
    return { id, nik };
  }

  function tutupKehamilan(request: APIRequestContext, token: string, id: number, kehamilanKe: number) {
    return fixtureData(request.put(`${API_HOST}/api/v1/sasaran/bumil/${id}/tutup-kehamilan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        status: 'selesai',
        tanggal_selesai: tanggalRelatif(-12),
        persalinan_ke: kehamilanKe,
        tempat_persalinan: 'Puskesmas',
      },
    }));
  }

  async function siapkanBumilPindah(request: APIRequestContext, token: string) {
    const bumil = await buatBumil(request, token);
    await fixtureData(request.delete(`${API_HOST}/api/v1/sasaran/bumil/${bumil.id}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { alasan_hapus: 'pindah' },
    }));
    return bumil;
  }

  test('M4-01 Bidan/Kader melihat daftar Bumil — hanya tampil Posyandu sendiri', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.get(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    const allSamePosyandu = body.data.data.every((b: any) => b.posyandu_id === 1 || String(b.posyandu_id) === "1");
    expect(allSamePosyandu).toBe(true);
  });

  test('M4-02 Role global melihat semua Bumil', async ({ request }) => {
    const token = await getToken(request, 'kepala_puskesmas');
    const res = await request.get(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.data.length).toBeGreaterThan(0);
  });

  test('M4-03 Bidan berhasil mendaftarkan Ibu Hamil baru', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: validBumilPayload
    });
    expect(res.status()).toBe(201);
  });

  test('M4-04 Kader berhasil mendaftarkan Ibu Hamil baru', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validBumilPayload, nik: NIK_BUMIL_KADER, nama_ibu: 'Ny. Kader M4', kehamilan_ke: 2, jarak_tahun: 2 }
    });
    expect(res.status()).toBe(201);
    const body = await res.json();
  });

  test('M4-05 Bidan gagal mendaftarkan Bumil di Posyandu lain', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validBumilPayload, nik: NIK_BUMIL_INVALID, posyandu_id: 2 } // Posyandu 2 bukan wilayah bidan_1
    });
    expect(res.status()).toBe(422);
  });

  test('M4-06 Pendaftaran Bumil gagal jika field wajib kosong', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  test('M4-07 Hanya Bidan yang dapat melihat daftar Bumil Overdue', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const res = await request.get(`${API_HOST}/api/v1/sasaran/bumil/overdue`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M4-08 Role selain Bidan ditolak akses daftar Bumil Overdue', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.get(`${API_HOST}/api/v1/sasaran/bumil/overdue`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(403);
  });

  test('M4-09 Semua role dapat melihat detail Ibu Hamil', async ({ request }) => {
    const token = await getToken(request, 'nakes_1');
    const { id } = await buatBumil(request, await getToken(request, 'bidan_1'));
    const res = await request.get(`${API_HOST}/api/v1/sasaran/bumil/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M4-10 Semua role dapat melihat riwayat kunjungan Bumil', async ({ request }) => {
    const token = await getToken(request, 'admin');
    const { id } = await buatBumil(request, await getToken(request, 'bidan_1'));
    const res = await request.get(`${API_HOST}/api/v1/sasaran/bumil/${id}/riwayat`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
  });

  test('M4-11 Bidan berhasil mengupdate data Ibu Hamil', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { id, nik } = await buatBumil(request, token);
    const res = await request.put(`${API_HOST}/api/v1/sasaran/bumil/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        ...validBumilPayload,
        nik,
        nama_ibu: 'Ny. Kader Updated'
      }
    });
    expect(res.status()).toBe(200);
  });

  test('M4-12 Bidan berhasil menghapus (soft delete) Ibu Hamil', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const buatRes = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validBumilPayload, nik: NIK_BUMIL_HAPUS, nama_ibu: 'Ny. Target Hapus M4' }
    });
    expect(buatRes.status()).toBe(201);
    const buatData = await buatRes.json();
    const targetHapusId = buatData.data.id;

    const res = await request.delete(`${API_HOST}/api/v1/sasaran/bumil/${targetHapusId}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { alasan_hapus: 'lainnya' }
    });
    expect(res.status()).toBe(200);
  });

  test('M4-13 Kader ditolak menghapus Ibu Hamil', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const { id } = await buatBumil(request, await getToken(request, 'bidan_1'));
    const res = await request.delete(`${API_HOST}/api/v1/sasaran/bumil/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(403);
  });

  test('M4-14 Bidan/Kader berhasil menutup kehamilan aktif', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { id } = await buatBumil(request, token, 2);
    const res = await request.put(`${API_HOST}/api/v1/sasaran/bumil/${id}/tutup-kehamilan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        status: 'selesai',
        tanggal_selesai: tanggalRelatif(-12),
        catatan: 'Melahirkan dengan selamat',
        persalinan_ke: 2,
        tempat_persalinan: 'Puskesmas'
      }
    });
    expect(res.status()).toBe(200);
  });

  test('M4-15 Bidan/Kader berhasil menambah data kehamilan baru', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { id } = await buatBumil(request, token, 2);
    await tutupKehamilan(request, token, id, 2);
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil/${id}/kehamilan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        kehamilan_ke: 3,
        hpht_pendaftaran: tanggalRelatif(-9),
        kepemilikan_buku_kia: 1
      }
    });
    expect(res.status()).toBe(201);
  });

  test('M4-16 Tambah kehamilan gagal jika masih ada kehamilan aktif', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { id } = await buatBumil(request, token, 3);
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil/${id}/kehamilan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        kehamilan_ke: 4,
        hpht_pendaftaran: tanggalRelatif(-8),
        kepemilikan_buku_kia: 1
      }
    });
    expect(res.status()).toBe(422);
  });

  test('M4-17 Tambah kehamilan gagal jika field wajib kosong', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const { id } = await buatBumil(request, await getToken(request, 'bidan_1'));
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil/${id}/kehamilan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {}
    });
    expect(res.status()).toBe(422);
  });

  test('M4-18 Tutup kehamilan gagal jika tidak ada kehamilan aktif', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { id } = await buatBumil(request, token, 3);
    await tutupKehamilan(request, token, id, 3);
    // Coba tutup lagi saat sudah tidak ada kehamilan aktif
    const res = await request.put(`${API_HOST}/api/v1/sasaran/bumil/${id}/tutup-kehamilan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        status: 'selesai',
        tanggal_selesai: tanggalRelatif(-8),
        persalinan_ke: 3,
        tempat_persalinan: 'Puskesmas'
      }
    });
    expect(res.status()).toBe(422);
  });

  test('M4-19 Restore & Mutasi Bumil berhasil', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { nik } = await siapkanBumilPindah(request, token);
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil/restore-mutasi`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        nik,
        posyandu_id: 1
      }
    });
    expect(res.status()).toBe(200);
  });

  test('M4-20 Cek NIK mengenali NIK yang sudah terdaftar sebagai Ibu Hamil aktif', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const { nik } = await buatBumil(request, await getToken(request, 'bidan_1'));
    const res = await request.get(`${API_HOST}/api/v1/sasaran/check-nik/${nik}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.is_exists).toBe(true);
    expect(body.data.tipe_sasaran).toBe('ibu_hamil');
  });

  test('M4-21 Pendaftaran Bumil gagal jika NIK sudah terdaftar sebagai Bumil aktif', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { nik } = await buatBumil(request, token);
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validBumilPayload, nik, nama_ibu: 'Bumil Duplikat' }
    });
    expect(res.status()).toBe(422);
  });

  test('M4-22 Pendaftaran Bumil gagal jika HPHT berada di masa depan atau melebihi 11 bulan yang lalu', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    
    // HPHT besok (masa depan)
    const besok = new Date();
    besok.setDate(besok.getDate() + 2);
    const hphtMasaDepan = besok.toISOString().slice(0, 10);
    const resDepan = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validBumilPayload, nik: nikFixture(), hpht_pendaftaran: hphtMasaDepan }
    });
    expect(resDepan.status()).toBe(422);

    // HPHT 13 bulan lalu (terlalu lampau)
    const resLampau = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validBumilPayload, nik: nikFixture(), hpht_pendaftaran: tanggalRelatif(-531) }
    });
    expect(resLampau.status()).toBe(422);
  });

  test('M4-23 Pendaftaran Bumil gagal jika usia ibu di bawah 10 tahun', async ({ request }) => {
    const token = await getToken(request, 'kader_1_1');
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...validBumilPayload, nik: nikFixture(), tanggal_lahir: tanggalRelatif(-2112) }
    });
    expect(res.status()).toBe(422);
  });

  test('M4-24 Tambah episode kehamilan gagal jika nomor kehamilan tidak lebih besar dari riwayat sebelumnya', async ({ request }) => {
    const token = await getToken(request, 'bidan_1');
    const { id } = await buatBumil(request, token, 3);
    await tutupKehamilan(request, token, id, 3);
    const res = await request.post(`${API_HOST}/api/v1/sasaran/bumil/${id}/kehamilan`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        kehamilan_ke: 2, // Kurang dari maxKehamilan
        hpht_pendaftaran: tanggalRelatif(-8),
        kepemilikan_buku_kia: 1
      }
    });
    expect(res.status()).toBe(422);
  });

  test('M4-25 Bidan/Kader berhasil menutup kehamilan dengan status keguguran', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    
    // 1. Daftarkan bumil baru
    const buatRes = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: { ...validBumilPayload, nik: NIK_BUMIL_KEGUGURAN, nama_ibu: 'Ny. Keguguran Test' }
    });
    expect(buatRes.status()).toBe(201);
    const buatData = await buatRes.json();
    const bumilId = buatData.data.id;

    // 2. Tutup kehamilan dengan status 'keguguran' tanpa persalinan_ke & tempat_persalinan
    const tutupRes = await request.put(`${API_HOST}/api/v1/sasaran/bumil/${bumilId}/tutup-kehamilan`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: {
        status: 'keguguran',
        tanggal_selesai: tanggalRelatif(-13),
        catatan: 'Terjadi abortus spontan pada trimester 1'
      }
    });
    expect(tutupRes.status()).toBe(200);
  });

  test('M4-26 Tutup kehamilan dengan status selesai gagal jika tanggal selesai di masa depan atau tempat bersalin kosong', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    
    const nikUji = nikFixture();
    const buatRes = await request.post(`${API_HOST}/api/v1/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: { ...validBumilPayload, nik: nikUji, nama_ibu: 'Ny. Tutup Validasi' }
    });
    expect(buatRes.status()).toBe(201);
    const buatData = await buatRes.json();
    const bumilId = buatData.data.id;

    // A. Tanggal di masa depan
    const besok = new Date();
    besok.setDate(besok.getDate() + 2);
    const resMasaDepan = await request.put(`${API_HOST}/api/v1/sasaran/bumil/${bumilId}/tutup-kehamilan`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: {
        status: 'selesai',
        tanggal_selesai: besok.toISOString().slice(0, 10),
        persalinan_ke: 1,
        tempat_persalinan: 'Puskesmas'
      }
    });
    expect(resMasaDepan.status()).toBe(422);

    // B. Tempat persalinan kosong saat status = selesai
    const resTempatKosong = await request.put(`${API_HOST}/api/v1/sasaran/bumil/${bumilId}/tutup-kehamilan`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: {
        status: 'selesai',
        tanggal_selesai: tanggalRelatif(-13),
        persalinan_ke: 1
      }
    });
    expect(resTempatKosong.status()).toBe(422);
  });

  test('M4-27 Restore Bumil gagal jika sasaran masih aktif', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    const { nik } = await buatBumil(request, tokenBidan);
    const resAktif = await request.post(`${API_HOST}/api/v1/sasaran/bumil/restore-mutasi`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: { nik, posyandu_id: 1 }
    });
    expect(resAktif.status()).toBe(404);
  });

  test('M4-28 Restore Bumil ditolak jika ke Posyandu di luar wilayah tugas', async ({ request }) => {
    const tokenBidan = await getToken(request, 'bidan_1');
    const { nik } = await siapkanBumilPindah(request, tokenBidan);
    // Posyandu 2 ada di database, tapi Bidan 1 tidak ditugaskan di Posyandu 2 -> 403
    const resAkses = await request.post(`${API_HOST}/api/v1/sasaran/bumil/restore-mutasi`, {
      headers: { Authorization: `Bearer ${tokenBidan}` },
      data: { nik, posyandu_id: 2 }
    });
    expect(resAkses.status()).toBe(403);
  });

  test('M4-29 Role non-operasional ditolak mengupdate data Ibu Hamil', async ({ request }) => {
    const tokenNakes = await getToken(request, 'nakes_1');
    const updateRes = await request.put(`${API_HOST}/api/v1/sasaran/bumil/1`, {
      headers: { Authorization: `Bearer ${tokenNakes}` },
      data: { ...validBumilPayload, nama_ibu: 'Nakes Edit Ditolak' }
    });
    expect(updateRes.status()).toBe(403);
  });

  test('M4-30 Role selain Bidan ditolak menghapus Ibu Hamil', async ({ request }) => {
    const tokenAdmin = await getToken(request, 'admin');
    const deleteRes = await request.delete(`${API_HOST}/api/v1/sasaran/bumil/1`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` }
    });
    expect(deleteRes.status()).toBe(403);
  });

});
