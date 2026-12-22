
import type { APIRequestContext } from '@playwright/test';
import { API_URL, fixtureData, geserTanggalSesi, kodeFixture, loginFixture, nikFixture, tanggalRelatif } from './e2e';

type Jenis = 'balita' | 'bumil' | 'nifas';
type StatusIbu = 'tanpa-kehamilan-aktif' | 'belum-bersalin';
type Meja = 2 | 3 | 4 | 5 | 'selesai';

const payloadMeja = {
  balita: {
    ukur: { berat: 10.5, tinggi: 78, cara_ukur: 'berdiri', lila: 15, lingkar_kepala: 46, pitting_edema: 1 },
    tindakan: { vit_a: false, imunisasi: false, checklist_perkembangan_lengkap: true, obat_cacing: false, rujuk: false },
    edukasi: { asi_eksklusif: false, mt_pangan_lokal: false, mbg: false, kelas_ibu_balita: false, edukasi: true },
  },
  bumil: {
    ukur: { berat: 60, tinggi: 160, lila: 27 },
    tindakan: { tekanan_darah: '120/80', ttd_diterima: 30, rujuk: false },
    edukasi: { edukasi: true, mt_bumil_kek: false, mengikuti_kelas_ibu_hamil: false, mbg: false },
  },
  nifas: {
    ukur: { berat_badan: 55.5, lila: 26 },
    tindakan: { tekanan_darah: '120/80', pemberian_vit_a: false },
    edukasi: { edukasi: 'Konseling Nifas', menyusui: true, kb_pasca_persalinan: 'IUD' },
  },
};

/** Siapkan posyandu, petugas, dan sesi khusus untuk satu skenario pelayanan. */
export async function siapkanPelayanan(request: APIRequestContext, jenis: Jenis, bukaSesi = true) {
  const suffix = kodeFixture();
  const adminToken = await loginFixture(request, 'admin');
  const { id: posyanduId } = await fixtureData(request.post(`${API_URL}/master/posyandu`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { nama_posyandu: `Posyandu Uji ${jenis} ${suffix}`, alamat_lengkap: 'Alamat Uji', nagari_id: 1 },
  }));

  function buatPetugas(role: 'bidan' | 'kader' | 'nakes') {
    return fixtureData(request.post(`${API_URL}/master/user`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        username: `${role}_uji_${suffix}`,
        nama_lengkap: `${role} Uji ${suffix}`,
        password: 'password123',
        jenis_kelamin: 'P',
        role,
        posyandu_ids: role === 'nakes' ? [] : [posyanduId],
      },
    }));
  }

  const bidan = await buatPetugas('bidan');
  const kader = await buatPetugas('kader');
  const nakes = await buatPetugas('nakes');
  const kiToken = await loginFixture(request, 'koord_imunisasi');
  const kpsToken = await loginFixture(request, 'kepala_puskesmas');
  const { id: jadwalId } = await fixtureData(request.post(`${API_URL}/jadwal-posyandu`, {
    headers: { Authorization: `Bearer ${kiToken}` },
    data: { posyandu_id: posyanduId, tanggal_sesi: tanggalRelatif(0), petugas: [nakes.id] },
  }));
  await fixtureData(request.patch(`${API_URL}/jadwal-posyandu/${jadwalId}/approve`, {
    headers: { Authorization: `Bearer ${kpsToken}` },
    data: { status_acc: 'disetujui' },
  }));
  const bidanToken = await loginFixture(request, bidan.username);
  if (bukaSesi) {
    await fixtureData(request.post(`${API_URL}/jadwal-posyandu/start`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { posyandu_id: posyanduId },
    }));
  }

  async function buatSasaran(status?: StatusIbu): Promise<number> {
    const nik = nikFixture();
    const alamat = { nagari_id: 1, posyandu_id: posyanduId, alamat_lengkap: 'Alamat Uji' };
    if (jenis === 'balita') {
      const { id } = await fixtureData(request.post(`${API_URL}/sasaran/balita`, {
        headers: { Authorization: `Bearer ${bidanToken}` },
        data: {
          ...alamat, nik, nama_anak: `Balita ${nik}`, tgl_lahir: tanggalRelatif(-1382), jenis_kelamin: 'L',
          anak_ke: 1, usia_hamil: 38, berat_lahir: 3.1, punya_buku_kia: 1, kia_bayi_kecil: 0, imd: 1,
          nama_ortu: 'Ibu Balita', nik_ortu: '1301000000100000',
        },
      }));
      return id;
    }

    const { id } = await fixtureData(request.post(`${API_URL}/sasaran/bumil`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: {
        ...alamat, nik, nama_ibu: `Ibu ${nik}`, tanggal_lahir: '1995-05-15',
        kehamilan_ke: 1, tinggi_badan: 158, lila_baseline: 26, berat_badan_sebelum_hamil: 55,
        hpht_pendaftaran: tanggalRelatif(jenis === 'nifas' ? -286 : -105),
        kepemilikan_buku_kia: 1,
      },
    }));
    if (status === 'tanpa-kehamilan-aktif' || (jenis === 'nifas' && status !== 'belum-bersalin')) {
      await fixtureData(request.put(`${API_URL}/sasaran/bumil/${id}/tutup-kehamilan`, {
        headers: { Authorization: `Bearer ${bidanToken}` },
        data: {
          status: 'selesai',
          tanggal_selesai: tanggalRelatif(status === 'tanpa-kehamilan-aktif' ? -43 : -10),
          persalinan_ke: 1,
          tempat_persalinan: 'Puskesmas',
        },
      }));
    }
    return id;
  }

  async function checkIn(sasaranId: number, meja: Meja = 2, ukuran: Record<string, number> = {}): Promise<number> {
    const kaderToken = await loginFixture(request, kader.username);
    const kunjungan = `${API_URL}/kunjungan/${jenis}`;
    const { id } = await fixtureData(request.post(`${kunjungan}/check-in`, {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: { id: sasaranId },
    }));
    if (meja === 2) return id;

    const payload = payloadMeja[jenis];
    await fixtureData(request.put(`${kunjungan}/${id}/ukur`, {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: { ...payload.ukur, ...ukuran },
    }));
    if (meja === 3) return id;

    await fixtureData(request.put(`${kunjungan}/${id}/catat`, {
      headers: { Authorization: `Bearer ${kaderToken}` },
    }));
    if (meja === 4) return id;

    await fixtureData(request.put(`${kunjungan}/${id}/tindakan`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: payload.tindakan,
    }));
    if (meja === 5) return id;

    await fixtureData(request.put(`${kunjungan}/${id}/edukasi`, {
      headers: { Authorization: `Bearer ${kaderToken}` },
      data: payload.edukasi,
    }));
    return id;
  }

  async function tutupSesi() {
    await fixtureData(request.post(`${API_URL}/jadwal-posyandu/close`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
      data: { posyandu_id: posyanduId, force: true },
    }));
  }

  async function siapkanMangkir(jumlah: number) {
    const ids: number[] = [];
    for (let i = 0; i < jumlah; i++) {
      ids.push(await checkIn(await buatSasaran()));
    }
    await tutupSesi();
    return ids;
  }

  async function mulaiSweeping(id: number) {
    await fixtureData(request.put(`${API_URL}/kunjungan/${jenis}/${id}/mulai-sweeping`, {
      headers: { Authorization: `Bearer ${bidanToken}` },
    }));
  }

  return {
    adminToken,
    bidanUsername: bidan.username as string,
    kaderUsername: kader.username as string,
    nakesUsername: nakes.username as string,
    buatSasaran,
    checkIn,
    tutupSesi,
    siapkanMangkir,
    mulaiSweeping,
    jadikanHistoris: () => geserTanggalSesi(jadwalId, tanggalRelatif(-1)),
  };
}

