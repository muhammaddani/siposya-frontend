import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDate } from '@/lib/utils';

/**
 * Peringatan sebelum mendaftarkan sasaran baru: ada sasaran AKTIF dengan identitas sama tetapi NIK
 * berbeda (mis. dulu didaftarkan dengan NIK sementara). Memperbarui NIK data lama menjaga riwayat
 * kunjungannya; data dobel tidak dihitung dalam laporan.
 */
const DialogKemungkinanDobel = ({ open, kandidat = [], jenis = 'balita', onBukaDataLama, onLanjutkan, onBatal, isSubmitting = false }) => (
  <Dialog open={open} onOpenChange={(o) => { if (!o) onBatal(); }}>
    <DialogContent className="sm:max-w-[480px]">
      <DialogHeader>
        <DialogTitle className="text-amber-600">Kemungkinan Sudah Terdaftar</DialogTitle>
        <DialogDescription>
          {jenis === 'balita'
            ? 'Ada balita aktif dengan tanggal lahir dan NIK ibu yang sama, tetapi NIK anak berbeda.'
            : 'Ada ibu aktif dengan nama dan tanggal lahir yang sama, tetapi NIK berbeda.'}
        </DialogDescription>
      </DialogHeader>

      <ul className="space-y-2 py-2">
        {kandidat.map((k, i) => (
          <li key={k.id ?? `lain-${i}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
            <div className="text-sm">
              <div className="font-semibold text-slate-800">{k.nama}</div>
              <div className="text-xs text-slate-500">
                Lahir {formatDate(k.tgl_lahir)}
                {k.milik_sendiri ? ` · ${k.nama_posyandu ?? 'Posyandu Anda'} · NIK …${k.nik_akhir}` : ' · Posyandu lain'}
              </div>
            </div>
            {k.milik_sendiri && k.id && (
              <Button size="sm" variant="outline" onClick={() => onBukaDataLama(k.id)} disabled={isSubmitting}
                className="shrink-0 border-teal-200 text-teal-700 hover:bg-teal-50">
                Buka data lama
              </Button>
            )}
          </li>
        ))}
      </ul>

      <p className="text-xs text-slate-500">
        Jika orangnya sama, perbarui NIK pada data lama agar riwayat kunjungannya tetap utuh. Jika ada di
        posyandu lain dan memang pindah, minta posyandu asal menghapusnya dengan alasan &quot;Pindah&quot;, lalu daftarkan ulang NIK yang sama.
      </p>

      <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 mt-2">
        <Button variant="outline" onClick={onBatal} disabled={isSubmitting}>Batal</Button>
        <Button onClick={onLanjutkan} disabled={isSubmitting} className="bg-amber-600 hover:bg-amber-700 text-white">
          Bukan orang yang sama, tetap daftar
        </Button>
      </div>
    </DialogContent>
  </Dialog>
);

export default DialogKemungkinanDobel;
