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

/** Monitoring MPASI hanya pada bulan akhir triwulan kalender (sama dengan BE JadwalMonitoringMpasi::BULAN_MONITORING). */
export const BULAN_MONITORING_MPASI = [3, 6, 9, 12];

export function isBulanMonitoringMpasi(value) {
  const d = parseDate(value);
  return !!d && BULAN_MONITORING_MPASI.includes(d.getMonth() + 1);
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

export function calculateGestationalAgeWeeks(hphtDateStr, endDateStr = null) {
  if (!hphtDateStr) return 0;
  const hpht = parseDate(hphtDateStr);
  const end = endDateStr ? parseDate(endDateStr) : new Date();
  
  const diffTime = Math.abs(end - hpht);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.floor(diffDays / 7);
}

export function calculateNifasAgeDays(tanggalSelesaiStr, endDateStr = null) {
  if (!tanggalSelesaiStr) return 0;
  const delivery = parseDate(tanggalSelesaiStr);
  const end = endDateStr ? parseDate(endDateStr) : new Date();
  
  const diffTime = end - delivery;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return diffDays < 0 ? 0 : diffDays;
}
