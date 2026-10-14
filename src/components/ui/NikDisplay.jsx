import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { salinKeClipboard } from '@/lib/utils';


export const NikDisplay = ({ nik, className = '' }) => {
  if (!nik) return null;

  const handleCopy = async (e) => {
    e.stopPropagation();
    // Dulu tidak di-await: di http klik melempar error, dan saat gagal toast sukses tetap muncul.
    if (await salinKeClipboard(nik)) {
      toast.success('NIK berhasil disalin!');
    } else {
      toast.error('NIK gagal disalin. Salin secara manual dari layar.');
    }
  };

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="font-mono text-xs">{nik}</span>
      <button
        onClick={handleCopy}
        type="button"
        className="p-1 text-slate-400 hover:text-teal-600 hover:bg-teal-50 rounded transition-colors"
        title="Salin NIK"
        aria-label="Salin NIK"
      >
        <Copy size={12} />
      </button>
    </span>
  );
};
