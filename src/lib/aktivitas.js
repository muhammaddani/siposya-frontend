/**
 * Catatan aktivitas terakhir yang DIBAGI semua tab (localStorage). Idle timeout dihitung dari
 * sini, sehingga aktivitas di satu tab memperpanjang sesi di semua tab, dan sesi yang
 * ditinggal (termasuk browser yang ditutup lalu dibuka lagi) berakhir sesuai batas.
 */
const KUNCI = 'siposya:aktivitas-terakhir';

export function bacaAktivitasTerakhir() {
  try {
    return Number(localStorage.getItem(KUNCI)) || 0;
  } catch {
    return 0;
  }
}

export function catatAktivitas(waktu = Date.now()) {
  try {
    localStorage.setItem(KUNCI, String(waktu));
  } catch {
    // Storage tidak tersedia (mode privat ketat): idle hanya berlaku per tab.
  }
}
