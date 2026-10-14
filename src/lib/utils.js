import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parse tanggal dari API. Field tanggal (cast date) dikirim BE sebagai 'YYYY-MM-DD';
 * `new Date('YYYY-MM-DD')` membacanya sebagai tengah malam UTC (07:00 WIB), jadi
 * tanggal-saja dibaca sebagai tengah malam lokal. Datetime (created_at, dst.) tetap via Date.
 */
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (DATE_ONLY.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(value);
}

/** Tanggal kalender lokal 'YYYY-MM-DD' (bukan toISOString yang memakai UTC). */
export function toLocalDateString(date = new Date()) {
  const d = parseDate(date);
  if (!d || isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Triwulan kalender suatu tanggal. Monitoring MPASI sekali per triwulan kalender, di bulan
 * mana pun (sama dengan BE JadwalMonitoringMpasi::diTriwulanYangSama).
 */
export function triwulanKalender(value) {
  const d = parseDate(value);
  if (!d || isNaN(d.getTime())) return null;
  return { triwulan: Math.floor(d.getMonth() / 3) + 1, tahun: d.getFullYear() };
}

export function samaTriwulan(a, b) {
  const x = triwulanKalender(a);
  const y = triwulanKalender(b);
  return !!x && !!y && x.triwulan === y.triwulan && x.tahun === y.tahun;
}

/** 'TW3 2026' */
export function labelTriwulan(value) {
  const t = triwulanKalender(value);
  return t ? `TW${t.triwulan} ${t.tahun}` : '-';
}

export const ANGKA_ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Evaluasi MPASI urut kronologis: indeks 0 = pemeriksaan ke-1. */
export function urutkanEvaluasiMpasi(list = []) {
  return [...list].sort((a, b) =>
    String(a.tanggal_monitoring).localeCompare(String(b.tanggal_monitoring)) || a.id - b.id);
}

export function todayLocal() {
  return toLocalDateString(new Date());
}

export function formatDate(dateString) {
  if (!dateString) return '-';
  const date = parseDate(dateString);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

/** Tanggal singkat tanpa tahun, mis. "5 Okt". */
export function formatTanggalPendek(dateString) {
  const date = parseDate(dateString);
  if (!date || isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(date);
}

/** Nama posyandu + tanggal sesi penugasan (nakes/petugas gizi), mis. "Posyandu A (5 Okt)". */
export function labelPosyanduPenugasan(posyandu) {
  if (!posyandu) return '';
  const tanggal = (posyandu.tanggal_sesi_penugasan || []).map(formatTanggalPendek).filter(Boolean);
  return tanggal.length ? `${posyandu.nama_posyandu} (${tanggal.join(', ')})` : posyandu.nama_posyandu;
}

export function formatDateTime(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date) + ' WIB';
}

export function calculateAgeInMonths(birthDateStr, endDateStr = null) {
  if (!birthDateStr) return 0;
  const birth = parseDate(birthDateStr);
  const end = endDateStr ? parseDate(endDateStr) : new Date();
  
  let months = (end.getFullYear() - birth.getFullYear()) * 12;
  months -= birth.getMonth();
  months += end.getMonth();
  
  if (end.getDate() < birth.getDate()) {
    months--;
  }
  return months < 0 ? 0 : months;
}

const MS_PER_HARI = 1000 * 60 * 60 * 24;

/**
 * Usia kehamilan dari HPHT sampai tanggal acuan (tanggal kunjungan bila ada, selain itu hari ini).
 * Dihitung per tanggal kalender (tanpa jam), dibulatkan ke bawah: 282 hari = 40 minggu 2 hari.
 * Mengembalikan null bila HPHT kosong atau setelah tanggal acuan (data tidak valid).
 */
export function hitungUsiaKehamilan(hphtDateStr, acuanDateStr = null) {
  const hpht = parseDate(hphtDateStr);
  const acuan = parseDate(acuanDateStr || todayLocal());
  if (!hpht || !acuan || isNaN(hpht.getTime()) || isNaN(acuan.getTime())) return null;

  // Math.round menetralkan selisih 1 jam bila ada pergantian DST di zona waktu perangkat.
  const totalHari = Math.round((acuan - hpht) / MS_PER_HARI);
  if (totalHari < 0) return null;
  return { minggu: Math.floor(totalHari / 7), hari: totalHari % 7, totalHari };
}

/** Teks usia kehamilan, misalnya "40 mgg 2 hr"; '-' bila tidak dapat dihitung. */
export function formatUsiaKehamilan(hphtDateStr, acuanDateStr = null) {
  const usia = hitungUsiaKehamilan(hphtDateStr, acuanDateStr);
  if (!usia) return '-';
  return usia.hari ? `${usia.minggu} mgg ${usia.hari} hr` : `${usia.minggu} mgg`;
}

export function calculateNifasAgeDays(tanggalSelesaiStr, endDateStr = null) {
  if (!tanggalSelesaiStr) return 0;
  const delivery = parseDate(tanggalSelesaiStr);
  const end = endDateStr ? parseDate(endDateStr) : new Date();
  
  const diffTime = end - delivery;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return diffDays < 0 ? 0 : diffDays;
}

/**
 * Ringkas hasil Promise.allSettled dari banyak request terpisah (BE tidak punya endpoint batch,
 * jadi sebagian bisa berhasil dan sebagian gagal). labels[i] menamai request ke-i untuk pesan.
 */
export function ringkasHasilMassal(results, labels = []) {
  const gagal = [];
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      gagal.push({ index: i, label: labels[i], pesan: r.reason?.response?.data?.message || 'Gagal diproses' });
    }
  });
  return { jumlahBerhasil: results.length - gagal.length, gagal };
}

export function pesanGagalMassal(gagal) {
  return gagal.map(g => (g.label ? `${g.label}: ${g.pesan}` : g.pesan)).join(' • ');
}

/**
 * Pesan error untuk pengguna dari error axios: pesan dari BE, BUKAN teks bawaan axios
 * ("Request failed with status code 403"). Respons dengan `errors` (validasi) -> pesan field
 * pertama; tanpa `errors` (errorResponse, abort, middleware role) -> `message`.
 * Error non-axios (mis. new Error(pesanBE) yang dilempar sendiri) memakai pesannya.
 */
export function pesanErrorApi(error, fallback = 'Terjadi kesalahan. Silakan coba lagi.') {
  if (!error?.response) {
    if (error && !error.isAxiosError && error.message) return error.message;
    return 'Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.';
  }
  const data = error.response.data;
  if (data && typeof data === 'object' && !(data instanceof Blob)) {
    if (data.errors && typeof data.errors === 'object') {
      const pertama = Object.values(data.errors)[0];
      if (Array.isArray(pertama) && pertama[0]) return pertama[0];
    }
    if (data.message) return data.message;
  }
  return fallback;
}

/** Pasang error validasi BE ke field react-hook-form. Mengembalikan true bila ada error field. */
export function terapkanErrorField(error, setError) {
  const errors = error?.response?.data?.errors;
  if (!errors || typeof errors !== 'object') return false;
  Object.entries(errors).forEach(([key, pesan]) => setError(key, { type: 'server', message: Array.isArray(pesan) ? pesan[0] : String(pesan) }));
  return true;
}

/** Seperti pesanErrorApi untuk unduhan (responseType 'blob'): body error JSON dibaca dari Blob. */
export async function pesanErrorApiBlob(error, fallback) {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      const json = JSON.parse(await data.text());
      return pesanErrorApi({ ...error, response: { ...error.response, data: json } }, fallback);
    } catch {
      // Bukan JSON (mis. halaman error proxy): pakai fallback.
    }
  }
  return pesanErrorApi(error, fallback);
}

/**
 * Salin teks ke clipboard. navigator.clipboard hanya ada di konteks aman (https/localhost);
 * di http (mis. alamat IP lokal di tablet posyandu) dipakai cadangan textarea + execCommand.
 * Mengembalikan true bila berhasil, agar pemanggil tidak menampilkan "berhasil" saat gagal.
 */
export async function salinKeClipboard(teks) {
  try {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(teks);
      return true;
    }
  } catch {
    // Ditolak browser (izin/fokus): coba cara cadangan.
  }
  try {
    const area = document.createElement('textarea');
    area.value = teks;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const berhasil = document.execCommand('copy');
    document.body.removeChild(area);
    return berhasil;
  } catch {
    return false;
  }
}
