import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { 
  LayoutDashboard, 
  Users, 
  Activity, 
  FileSpreadsheet,
  History,
  ChevronUp,
  Baby,
  Calendar as CalendarIcon,
  CheckCircle2,
  MapPin
} from 'lucide-react';

const SidebarNav = ({ onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [isSasaranOpen, setIsSasaranOpen] = useState(false);
  
  // Auto-open/close dropdown based on route
  useEffect(() => {
    if (location.pathname.startsWith('/sasaran')) {
      setIsSasaranOpen(true);
    } else {
      setIsSasaranOpen(false);
    }
  }, [location.pathname]);

  return (
    <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
      <div className="mt-4"></div>
      
      {[
        (['kepala_puskesmas', 'bidan', 'koordinator_imunisasi', 'koordinator_gizi'].includes(user?.role)) && { path: '/dashboard', label: 'Dasbor', icon: LayoutDashboard },
        { path: '/kalender', label: 'Kalender Operasional', icon: CalendarIcon },
        (['kader', 'nakes', 'bidan', 'petugas_gizi'].includes(user?.role)) && { path: '/kunjungan', label: 'Pelayanan Kunjungan', icon: Activity },
        (['petugas_gizi', 'koordinator_gizi'].includes(user?.role)) && { path: '/mpasi', label: 'Monitoring MPASI', icon: Baby },
        (['kepala_puskesmas', 'bidan', 'kader', 'koordinator_imunisasi', 'koordinator_gizi', 'nakes', 'petugas_gizi'].includes(user?.role)) && { isDropdown: true, label: 'Data Sasaran', icon: Users, id: 'sasaran' },
        (['kepala_puskesmas', 'bidan', 'koordinator_imunisasi', 'koordinator_gizi', 'petugas_gizi'].includes(user?.role)) && { path: '/laporan', label: 'Ekspor Laporan', icon: FileSpreadsheet },
        (['koordinator_imunisasi'].includes(user?.role)) && { path: '/jadwal', label: 'Jadwal Posyandu', icon: CalendarIcon },
        (['koordinator_gizi'].includes(user?.role)) && { path: '/jadwal-mpasi', label: 'Jadwal MPASI', icon: CalendarIcon },
        (user?.role === 'kepala_puskesmas') && { path: '/persetujuan', label: 'Pusat Persetujuan', icon: CheckCircle2 },

      ].filter(Boolean).map((item) => {
        const Icon = item.icon;
        
        if (item.isDropdown && item.id === 'sasaran') {
          return (
            <div key="sasaran-group" className="space-y-1">
              <button 
                onClick={() => setIsSasaranOpen(!isSasaranOpen)}
                className={`w-full flex items-center justify-between px-3 py-3 rounded-xl transition-all duration-200 ${
                  location.pathname.startsWith('/sasaran') ? 'bg-teal-50 text-teal-700 font-bold shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon size={20} className={location.pathname.startsWith('/sasaran') ? 'text-teal-600' : 'text-slate-500'} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </div>
                <ChevronUp size={16} className={`transition-transform text-slate-400 ${isSasaranOpen ? 'rotate-180' : ''}`} />
              </button>
              
              {isSasaranOpen && (
                <div className="pl-11 pr-3 mt-1 space-y-1 overflow-hidden transition-all">
                  <button
                    onClick={() => { navigate('/sasaran?tab=balita'); if(onClose) onClose(); }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-all flex items-center gap-2 ${
                      location.pathname === '/sasaran' && (!location.search || location.search.includes('tab=balita'))
                        ? 'bg-teal-100 text-teal-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Sasaran Balita
                  </button>
                  <button
                    onClick={() => { navigate('/sasaran?tab=bumil'); if(onClose) onClose(); }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-all flex items-center gap-2 ${
                      location.pathname === '/sasaran' && location.search.includes('tab=bumil')
                        ? 'bg-teal-100 text-teal-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Sasaran Ibu Hamil & Nifas
                  </button>
                </div>
              )}
            </div>
          );
        }
        
        const isActive = location.pathname.startsWith(item.path);
        
        return (
          <button 
            key={item.path}
            onClick={() => {
              navigate(item.path);
              if (onClose) onClose();
            }} 
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 ${
              isActive 
                ? 'bg-teal-50 text-teal-700 font-bold shadow-sm' 
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
            }`}
          >
            <Icon size={20} className={isActive ? 'text-teal-600' : 'text-slate-500'} />
            <span className="text-left whitespace-nowrap">{item.label}</span>
          </button>
        );
      })}

      {/* Tautan Khusus Admin */}
      {user?.role === 'admin' && (
        <>
          {[
            { path: '/admin/users', label: 'Petugas / Kader', icon: Users },
            { path: '/admin/posyandu', label: 'Data Posyandu', icon: Activity },
            { path: '/admin/nagari', label: 'Data Nagari', icon: MapPin },
            { path: '/admin/audit', label: 'Riwayat Aktivitas', icon: History },
          ].map((item) => {
            const isActive = location.pathname.startsWith(item.path);
            const Icon = item.icon;
            
            return (
              <button 
                key={item.path}
                onClick={() => {
                  navigate(item.path);
                  if (onClose) onClose();
                }} 
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 ${
                  isActive 
                    ? 'bg-red-50 text-red-700 font-bold shadow-sm' 
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                }`}
              >
                <Icon size={20} className={isActive ? 'text-red-600' : 'text-slate-500'} />
                <span className="text-left whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </>
      )}
    </nav>
  );
};

export default SidebarNav;
