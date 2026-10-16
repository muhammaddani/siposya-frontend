import { useState, useEffect } from 'react';
import { AlertCircle, X, ArrowRight } from 'lucide-react';
import WhatsAppIcon from '@/components/WhatsAppIcon';
import api from '@/lib/axios';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { formatDate, formatUsiaKehamilan } from '@/lib/utils';

export default function KehamilanOverdueAlert() {
  const [overdueList, setOverdueList] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Only fetch if user is logged in and has appropriate role
    if (!user || user.role !== 'bidan') return;
    
    const fetchOverdue = async () => {
      try {
        const response = await api.get('/sasaran/bumil/overdue');
        if (response.data?.success) {
          setOverdueList(response.data.data);
        }
      } catch (error) {
        console.error('Failed to fetch overdue pregnancies:', error);
      }
    };

    fetchOverdue();
  }, [user]);

  if (overdueList.length === 0 || isDismissed) return null;

  const formatWA = (phone) => {
    if (!phone) return '';
    let formatted = phone.replace(/\D/g, '');
    if (formatted.startsWith('0')) formatted = '62' + formatted.substring(1);
    return formatted;
  };

  return (
    <>
      {/* Sticky Banner */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-full max-w-lg px-4 animate-in slide-in-from-bottom-5 fade-in duration-500">
        <div className="bg-red-500 text-white rounded-lg shadow-xl shadow-red-500/20 p-4 flex items-start gap-4">
          <div className="bg-white/20 p-2 rounded-full shrink-0">
            <AlertCircle className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 pt-0.5">
            <h3 className="font-semibold text-sm">Perlu Konfirmasi Persalinan</h3>
            <p className="text-white/90 text-xs mt-1 leading-relaxed">
              Ada {overdueList.length} ibu hamil dengan usia kehamilan 42 minggu atau lebih (HPHT + 294 hari).
              Mohon pastikan apakah sudah bersalin.
            </p>
            <button 
              onClick={() => setIsOpen(true)}
              className="mt-3 bg-white text-red-600 text-xs font-semibold px-4 py-1.5 rounded-full hover:bg-red-50 transition-colors shadow-sm"
            >
              Lihat Daftar Nama &rarr;
            </button>
          </div>
          <button 
            onClick={() => setIsDismissed(true)}
            className="text-white/70 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Modal Detail */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="w-[95vw] sm:max-w-xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-red-600 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Tindakan Diperlukan
            </DialogTitle>
            <DialogDescription>
              Usia kehamilan berikut sudah 42 minggu atau lebih. Hubungi ibu bersangkutan atau perbarui data
              (Koreksi HPHT / Tutup Kehamilan). Kehamilan yang tidak dikonfirmasi sampai 12 bulan sejak HPHT
              akan ditutup otomatis sebagai &quot;Tidak Terpantau&quot;.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto pr-2 mt-4 space-y-3">
            {overdueList.map((bumil, idx) => {
              const activeKehamilan = bumil.kehamilans?.find(k => k.status === 'aktif');
              const hpht = activeKehamilan ? formatDate(activeKehamilan.hpht) : '-';
              
              return (
                <div key={idx} className="bg-red-50/50 border border-red-100 rounded-lg p-4 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                  <div>
                    <h4 className="font-semibold text-slate-800">{bumil.nama_ibu}</h4>
                    <div className="text-sm text-slate-600 mt-1 grid grid-cols-2 gap-x-4 gap-y-1">
                      <p>HPHT: <span className="font-medium text-slate-800">{hpht}</span></p>
                      <p>Usia: <span className="font-medium text-slate-800">{activeKehamilan ? formatUsiaKehamilan(activeKehamilan.hpht) : '-'}</span></p>
                      <p>Posyandu: <span className="font-medium text-slate-800">{bumil.posyandu?.nama_posyandu}</span></p>
                      {bumil.no_telp && <p className="col-span-2">No. HP: {bumil.no_telp}</p>}
                    </div>
                  </div>
                  
                  <div className="flex flex-row sm:flex-col-reverse gap-2 w-full sm:w-auto">
                    {bumil.no_telp && (
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="w-full justify-start text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 border-emerald-200"
                        onClick={() => window.open(`https://wa.me/${formatWA(bumil.no_telp)}`, '_blank')}
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5 mr-2" />
                        Hubungi WA
                      </Button>
                    )}
                    <Button 
                      size="sm" 
                      className="w-full justify-start bg-red-600 hover:bg-red-700 text-white"
                      onClick={() => {
                        setIsOpen(false);
                        navigate('/sasaran?tab=bumil');
                      }}
                    >
                      Perbarui Data
                      <ArrowRight className="w-3.5 h-3.5 ml-2" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
