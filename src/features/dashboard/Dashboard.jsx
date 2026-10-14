import PopulasiSection from './components/PopulasiSection';
import KinerjaSection from './components/KinerjaSection';
import KehamilanOverdueAlert from './components/KehamilanOverdueAlert';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

const Dashboard = () => {
  const { user } = useAuth();

  return (
    <div className="p-3 md:p-6 space-y-3 md:space-y-5 max-w-7xl mx-auto relative">
      <KehamilanOverdueAlert />
      
      {/* Header Section */}
      <div className="mb-6 md:mb-8 mt-2 px-1">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">
          Selamat datang, <span className="text-teal-600">{user?.nama_lengkap}</span>
        </h1>
      </div>

      {/* Konten Dashboard berdasarkan role akan di-render di sini */}
      {(['bidan', 'kepala_puskesmas', 'koordinator_imunisasi', 'koordinator_gizi'].includes(user?.role)) ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
          {/* Kolom Kiri: Kinerja D/S (Lebar 2/3) */}
          <div className="lg:col-span-2">
            <KinerjaSection />
          </div>

          {/* Kolom Kanan: Populasi Sasaran (Lebar 1/3) */}
          <div className="flex flex-col h-full min-h-0">
            <PopulasiSection />
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8 text-center space-y-6">
          <div className="w-20 h-20 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
            <MapPin size={40} />
          </div>
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-slate-800 mb-3">Selamat Bertugas, {user?.nama_lengkap}!</h2>
            <p className="text-slate-500 text-lg max-w-2xl mx-auto">
              Anda telah berhasil masuk ke SIPOSYA. 
              Gunakan menu di bawah ini untuk memulai aktivitas pelayanan atau mengelola data sasaran hari ini.
            </p>
          </div>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link 
              to="/kunjungan" 
              className="bg-teal-600 hover:bg-teal-700 text-white font-medium px-6 py-3 rounded-xl shadow-md hover:shadow-lg transition-all w-full sm:w-auto flex items-center justify-center"
            >
              Mulai Pelayanan 5 Langkah
            </Link>
            <Link 
              to="/sasaran" 
              className="bg-white hover:bg-slate-50 text-slate-700 font-medium px-6 py-3 rounded-xl border border-slate-200 shadow-sm transition-all w-full sm:w-auto flex items-center justify-center"
            >
              Lihat Data Sasaran
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
