import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

/**
 * Dialog alasan penolakan jadwal, satu bentuk untuk Pusat Persetujuan dan halaman Jadwal
 * Posyandu/MPASI (dulu halaman Jadwal memakai prompt() bawaan browser). Alasan wajib diisi dan
 * terlihat oleh pengaju jadwal. Isian dikendalikan induk agar bisa dikosongkan saat dibuka.
 */
const DialogAlasanTolak = ({ open, onOpenChange, alasan, onAlasanChange, onKonfirmasi, isSubmitting = false }) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Tolak Jadwal</DialogTitle>
        <DialogDescription>
          Silakan berikan alasan mengapa jadwal ini ditolak. Alasan akan terlihat oleh pengaju jadwal.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-4">
        <div className="space-y-2">
          <Label htmlFor="alasan_penolakan">Alasan Penolakan <span className="text-red-500">*</span></Label>
          <Input
            id="alasan_penolakan"
            value={alasan}
            onChange={(e) => onAlasanChange(e.target.value)}
            placeholder="Contoh: Tanggal bertabrakan dengan kegiatan desa..."
            autoFocus
          />
        </div>
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>Batal</Button>
          <Button variant="destructive" onClick={onKonfirmasi} disabled={isSubmitting || !alasan.trim()}>
            {isSubmitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            Konfirmasi Tolak
          </Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
);

export default DialogAlasanTolak;
