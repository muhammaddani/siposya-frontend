import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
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
  const birth = new Date(birthDateStr);
  const end = endDateStr ? new Date(endDateStr) : new Date();
  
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
  const hpht = new Date(hphtDateStr);
  const end = endDateStr ? new Date(endDateStr) : new Date();
  
  const diffTime = Math.abs(end - hpht);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.floor(diffDays / 7);
}

export function calculateNifasAgeDays(tanggalSelesaiStr, endDateStr = null) {
  if (!tanggalSelesaiStr) return 0;
  const delivery = new Date(tanggalSelesaiStr);
  const end = endDateStr ? new Date(endDateStr) : new Date();
  
  const diffTime = end - delivery;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return diffDays < 0 ? 0 : diffDays;
}
