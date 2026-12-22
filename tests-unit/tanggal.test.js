import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  calculateAgeInMonths,
  calculateNifasAgeDays,
  formatUsiaKehamilan,
  hitungUsiaKehamilan,
  labelTriwulan,
  parseDate,
  samaTriwulan,
  toLocalDateString,
  triwulanKalender,
  urutkanEvaluasiMpasi,
} from '../src/lib/utils.js';

describe('Tanggal kalender lokal', () => {
  test('tanggal tanpa jam dibaca pada tengah malam perangkat', () => {
    const tanggal = parseDate('2028-02-29');
    assert.equal(tanggal.getHours(), 0);
    assert.equal(toLocalDateString(tanggal), '2028-02-29');
  });

  test('tanggal lokal tetap sama menjelang pergantian hari', () => {
    assert.equal(toLocalDateString(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
  });

  test('tanggal kosong dan tidak valid tidak menghasilkan tanggal kalender', () => {
    assert.equal(parseDate(null), null);
    assert.equal(toLocalDateString('tanggal-tidak-valid'), null);
  });
});

describe('Umur balita dalam bulan penuh', () => {
  const kasus = [
    ['sehari sebelum usia enam bulan', '2024-01-15', '2024-07-14', 5],
    ['tepat usia enam bulan', '2024-01-15', '2024-07-15', 6],
    ['sehari sebelum usia 24 bulan', '2024-01-15', '2026-01-14', 23],
    ['tepat usia 24 bulan', '2024-01-15', '2026-01-15', 24],
    ['lahir hari kabisat dan acuan akhir Februari', '2024-02-29', '2026-02-28', 23],
    ['acuan lebih awal dari kelahiran', '2026-12-05', '2026-12-04', 0],
  ];

  for (const [nama, lahir, acuan, harapan] of kasus) {
    test(nama, () => assert.equal(calculateAgeInMonths(lahir, acuan), harapan));
  }
});

describe('Triwulan kalender MPASI', () => {
  test('hari pertama April masuk triwulan kedua', () => {
    assert.deepEqual(triwulanKalender('2026-04-01'), { triwulan: 2, tahun: 2026 });
    assert.equal(labelTriwulan('2026-04-01'), 'TW2 2026');
  });

  test('tanggal berbeda di triwulan yang sama cocok', () => {
    assert.equal(samaTriwulan('2026-10-01', '2026-12-31'), true);
  });

  test('tanggal di kedua sisi batas triwulan tidak cocok', () => {
    assert.equal(samaTriwulan('2026-03-31', '2026-04-01'), false);
  });

  test('nomor triwulan yang sama pada tahun berbeda tidak cocok', () => {
    assert.equal(samaTriwulan('2026-01-15', '2027-01-15'), false);
  });

  test('input tidak valid tidak cocok dengan tanggal valid', () => {
    assert.equal(samaTriwulan('tanggal-tidak-valid', '2026-01-15'), false);
  });

  test('evaluasi diurutkan menurut tanggal lalu ID tanpa mengubah daftar awal', () => {
    const evaluasi = [
      { id: 9, tanggal_monitoring: '2026-04-01' },
      { id: 5, tanggal_monitoring: '2026-03-31' },
      { id: 2, tanggal_monitoring: '2026-03-31' },
    ];
    assert.deepEqual(urutkanEvaluasiMpasi(evaluasi).map(({ id }) => id), [2, 5, 9]);
    assert.deepEqual(evaluasi.map(({ id }) => id), [9, 5, 2]);
  });
});

describe('Usia kehamilan dan nifas', () => {
  test('usia kehamilan 282 hari ditampilkan sebagai 40 minggu 2 hari', () => {
    assert.deepEqual(hitungUsiaKehamilan('2026-01-01', '2026-10-10'), { minggu: 40, hari: 2, totalHari: 282 });
    assert.equal(formatUsiaKehamilan('2026-01-01', '2026-10-10'), '40 mgg 2 hr');
  });

  test('HPHT setelah tanggal acuan tidak menghasilkan usia kehamilan', () => {
    assert.equal(hitungUsiaKehamilan('2026-04-16', '2026-04-15'), null);
  });

  test('HPHT kosong ditampilkan sebagai tanda hubung', () => {
    assert.equal(formatUsiaKehamilan(null, '2026-04-15'), '-');
  });

  test('hari persalinan dihitung sebagai hari ke-0', () => {
    assert.equal(calculateNifasAgeDays('2026-04-15', '2026-04-15'), 0);
  });

  test('hari ke-42 dan ke-43 nifas dapat dibedakan', () => {
    assert.equal(calculateNifasAgeDays('2026-03-04', '2026-04-15'), 42);
    assert.equal(calculateNifasAgeDays('2026-03-03', '2026-04-15'), 43);
  });
});
