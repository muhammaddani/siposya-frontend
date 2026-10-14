import { Copy } from 'lucide-react';
import { toast } from 'sonner';


export const NikDisplay = ({ nik, className = '' }) => {
  if (!nik) return null;

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(nik);
    toast.success('NIK berhasil disalin!');
  };

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="font-mono text-xs">{nik}</span>
      <button
        onClick={handleCopy}
        type="button"
        className="p-1 text-slate-400 hover:text-teal-600 hover:bg-teal-50 rounded transition-colors"
        title="Salin NIK"
      >
        <Copy size={12} />
      </button>
    </span>
  );
};
