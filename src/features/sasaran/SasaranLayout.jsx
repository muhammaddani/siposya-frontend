import { useSearchParams } from 'react-router-dom';
import BalitaList from './components/BalitaList';
import BumilList from './components/BumilList';

const SasaranLayout = () => {
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'balita';

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {activeTab === 'balita' ? 'Sasaran Balita' : 'Sasaran Ibu Hamil & Nifas'}
          </h1>
          <p className="text-sm text-slate-500 mt-1 hidden md:block">
            {activeTab === 'balita' 
              ? 'Manajemen identitas dan riwayat kunjungan Balita.'
              : 'Manajemen identitas dan riwayat kunjungan Ibu Hamil serta Ibu Nifas.'}
          </p>
        </div>
      </div>

      <div className="mt-2">
        {activeTab === 'balita' ? <BalitaList /> : <BumilList />}
      </div>
    </div>
  );
};

export default SasaranLayout;
