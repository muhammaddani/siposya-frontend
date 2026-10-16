import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, Scale, PenTool, Syringe, MessageSquareHeart, CheckCircle2 } from 'lucide-react';
import DaftarAntreanPerMeja from './components/DaftarAntreanPerMeja';
import DaftarMangkir from './components/DaftarMangkir';
import PosyanduSessionWidget from '@/features/dashboard/components/PosyanduSessionWidget';
import api from '@/lib/axios';
import useAuthStore from '@/store/authStore';

const KunjunganLayout = () => {
  const [activeTab, setActiveTab] = useState('meja1');
  const { activePosyanduId } = useAuthStore();

  // Fetch ringkasan antrean hari ini untuk badge counter di setiap tab
  const { data: summaryData } = useQuery({
    queryKey: ['antrean', 'hari-ini', activePosyanduId],
    queryFn: async () => {
      const response = await api.get('/antrean/hari-ini', {
        params: activePosyanduId ? { posyandu_id: activePosyanduId } : {}
      });
      return response.data.data;
    },
    refetchInterval: 15000,
  });



  // Hitung antrean per status dari data hari ini
  const countByStatus = (status) => {
    if (!summaryData) return 0;
    if (status === 'selesai') {
      const bSelesai = summaryData.balita.filter(b => b.status_pelayanan === 'selesai').length;
      const iSelesai = summaryData.ibu_hamil.filter(b => b.status_pelayanan === 'selesai').length;
      const nSelesai = (summaryData.ibu_nifas || []).filter(b => b.status_pelayanan === 'selesai').length;
      return bSelesai + iSelesai + nSelesai;
    }
    const balitaCount = (summaryData.balita || []).filter(b => b.status_pelayanan === status).length;
    const bumilCount = (summaryData.ibu_hamil || []).filter(b => b.status_pelayanan === status).length;
    const nifasCount = (summaryData.ibu_nifas || []).filter(b => b.status_pelayanan === status).length;
    return balitaCount + bumilCount + nifasCount;
  };

  const tabConfig = [
    {
      value: 'meja1',
      label: 'Langkah 1',
      sublabel: 'Pendaftaran',
      icon: ClipboardCheck,
      color: 'data-[state=active]:text-emerald-700 data-[state=active]:bg-emerald-50',
      count: null, // Langkah 1 tidak punya antrean
    },
    {
      value: 'meja2',
      label: 'Langkah 2',
      sublabel: 'Pengukuran',
      icon: Scale,
      color: 'data-[state=active]:text-yellow-700 data-[state=active]:bg-yellow-50',
      count: countByStatus('antri_meja_2'),
    },
    {
      value: 'meja3',
      label: 'Langkah 3',
      sublabel: 'Pencatatan',
      icon: PenTool,
      color: 'data-[state=active]:text-blue-700 data-[state=active]:bg-blue-50',
      count: countByStatus('antri_meja_3'),
    },
    {
      value: 'meja4',
      label: 'Langkah 4',
      sublabel: 'Pelayanan',
      icon: Syringe,
      color: 'data-[state=active]:text-red-700 data-[state=active]:bg-red-50',
      count: countByStatus('antri_meja_4'),
    },
    {
      value: 'meja5',
      label: 'Langkah 5',
      sublabel: 'Penyuluhan',
      icon: MessageSquareHeart,
      color: 'data-[state=active]:text-purple-700 data-[state=active]:bg-purple-50',
      count: countByStatus('antri_meja_5'),
    },
    {
      value: 'selesai',
      label: 'Selesai',
      sublabel: 'Selesai',
      icon: CheckCircle2,
      color: 'data-[state=active]:text-green-700 data-[state=active]:bg-green-50',
      count: null,
    },
  ];

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-1 md:space-y-2 max-w-7xl mx-auto w-full">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pelayanan Kunjungan</h1>
          <p className="text-sm text-slate-500 mt-1 hidden md:block">
            Pantau dan kelola antrean serta kunjungan posyandu bulan ini (sesi posyandu dan kunjungan rumah).
          </p>
        </div>
        <div className="w-full lg:w-auto shrink-0 min-w-[280px]">
          {/* Widget Sesi Posyandu (Khusus Bidan) ditarik sejajar judul */}
          <PosyanduSessionWidget />
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {/* Tab bar responsif: scroll horizontal di mobile dengan efek fade di pinggir (Full-Bleed) */}
        <div className="sticky top-0 z-20 bg-slate-50/90 backdrop-blur-md -mx-4 px-4 md:mx-0 md:px-0">
          <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-16px),transparent)] md:[mask-image:none] -mx-4 px-4 md:mx-0 md:px-0 pt-3 pb-1">
          <TabsList className="inline-flex w-max md:w-full md:flex h-auto min-h-[56px] gap-1 p-1 bg-slate-100 rounded-xl">
            {tabConfig.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className={`flex flex-col text-xs py-2 px-4 min-w-[80px] md:flex-1 h-full relative ${tab.color} rounded-lg`}
                >
                  <Icon className="h-4 w-4 mb-0.5" />
                  <span className="font-medium leading-tight">{tab.sublabel}</span>
                  {tab.count !== null && tab.count > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 bg-slate-600 text-white text-xs font-bold rounded-full min-w-[22px] h-[22px] flex items-center justify-center px-1.5 shadow-sm">
                      {tab.count}
                    </span>
                  )}
                </TabsTrigger>
              );
            })}
          </TabsList>
          </div>
        </div>

        <div className="bg-slate-50/80 rounded-xl border border-slate-200 overflow-hidden">
          {/* Langkah 1: Pendaftaran */}
          <TabsContent value="meja1" className="m-0">
            <div className="p-4">
              <DaftarMangkir />
            </div>
          </TabsContent>

          {/* Langkah 2-5: Antrean per langkah */}
          <TabsContent value="meja2" className="m-0">
            <DaftarAntreanPerMeja
              status="antri_meja_2"
              summaryData={summaryData}
              emptyMessage="Tidak ada pasien menunggu pengukuran."
            />
          </TabsContent>

          <TabsContent value="meja3" className="m-0">
            <DaftarAntreanPerMeja
              status="antri_meja_3"
              summaryData={summaryData}
              emptyMessage="Tidak ada pasien menunggu pencatatan KIA."
            />
          </TabsContent>

          <TabsContent value="meja4" className="m-0">
            <DaftarAntreanPerMeja
              status="antri_meja_4"
              summaryData={summaryData}
              emptyMessage="Tidak ada pasien menunggu tindakan nakes."
            />
          </TabsContent>

          <TabsContent value="meja5" className="m-0">
            <DaftarAntreanPerMeja
              status="antri_meja_5"
              summaryData={summaryData}
              emptyMessage="Tidak ada pasien menunggu penyuluhan."
            />
          </TabsContent>

          <TabsContent value="selesai" className="m-0">
            <DaftarAntreanPerMeja
              status="selesai"
              summaryData={summaryData}
              emptyMessage="Belum ada pasien yang selesai dilayani."
            />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
};

export default KunjunganLayout;
