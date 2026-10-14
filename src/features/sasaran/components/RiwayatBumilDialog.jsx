import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Activity, Scaling, HeartPulse, CalendarDays } from 'lucide-react';
import api from '@/lib/axios';
import { formatDate, formatUsiaKehamilan, calculateNifasAgeDays } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Badge } from '@/components/ui/badge';
import { NikDisplay } from '@/components/ui/NikDisplay';

import { useAuth } from '@/hooks/useAuth';
import PelayananBumilDrawer from '@/features/kunjungan/components/PelayananBumilDrawer';
import ResumeKunjunganBumilDialog from './ResumeKunjunganBumilDialog';
import PelayananNifasDrawer from '@/features/kunjungan/components/PelayananNifasDrawer';
import ResumeKunjunganNifasDialog from './ResumeKunjunganNifasDialog';
import PosyanduLainBadge from './PosyanduLainBadge';

const RiwayatBumilDialog = ({ id, nama, isOpen, onClose }) => {
  const { user } = useAuth();
  const [selectedKunjungan, setSelectedKunjungan] = useState(null);
  const [selectedKehamilanId, setSelectedKehamilanId] = useState(null);
  const queryClient = useQueryClient();

  // Hanya petugas pelayanan (sesuai route BE Meja 2-5) yang membuka drawer pelayanan; role lain,
  // termasuk petugas gizi, membuka Resume (baca saja). Dulu petugas gizi mendapat drawer yang
  // tampak bisa diisi lalu ditolak 403.
  const bisaMelayani = ['kader', 'bidan', 'nakes'].includes(user?.role);

  const { data, isLoading } = useQuery({
    queryKey: ['riwayat', 'bumil', id],
    queryFn: async () => {
      const response = await api.get(`/sasaran/bumil/${id}/riwayat`);
      return response.data.data;
    },
    enabled: isOpen && !!id, // Hanya jalan jika dialog terbuka dan id ada
  });

  const getStatusBadge = (status, isNifas = false) => {
    if (status === 'selesai') {
      return isNifas 
        ? <Badge className="bg-purple-100 text-purple-700 hover:bg-purple-100 border-none">Selesai</Badge>
        : <Badge className="bg-pink-100 text-pink-700 hover:bg-pink-100 border-none">Selesai</Badge>;
    }
    if (status === 'mangkir') return <Badge className="bg-red-100 text-red-700 hover:bg-red-100 border-none">Tidak Hadir</Badge>;
    return <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100 border-none">Belum Selesai</Badge>;
  };

  const activeKehamilan = data?.kehamilans?.find(k => k.id === selectedKehamilanId) || data?.kehamilans?.[0];

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()} disablePointerDismissal={false}>
        <DialogContent className="w-[95vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[85vh] flex flex-col p-0 overflow-hidden bg-slate-50 rounded-xl">
          <DialogHeader className="px-6 pt-4 pb-3 border-b border-slate-200 bg-white shrink-0 border-b-pink-100 text-left">
            <div className="flex items-start justify-between relative pr-8">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-slate-500 mb-0.5">Riwayat KIA</span>
                <DialogTitle className="text-lg sm:text-xl font-semibold text-slate-800 leading-tight">
                  {nama}
                </DialogTitle>
                <DialogDescription className="text-sm font-medium text-slate-600 flex items-center gap-1 sm:gap-2 mt-1">
                  <NikDisplay nik={data?.nik} className="text-slate-500 text-xs sm:text-sm"/>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-6 pt-2">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center h-40 text-slate-500">
                <Loader2 className="w-8 h-8 animate-spin text-pink-500 mb-2" />
                <p>Memuat rekam medis ANC...</p>
              </div>
            ) : data?.kehamilans?.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-slate-200 border-dashed">
                <Activity className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-lg font-medium text-slate-900">Belum Ada Riwayat</h3>
                <p className="text-slate-500 max-w-sm mx-auto mt-1 text-sm">
                  Ibu Hamil ini belum memiliki catatan riwayat pemeriksaan ANC.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {activeKehamilan && (
                  <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                    <div className="bg-pink-50 border-b border-pink-100 px-4 py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {data?.kehamilans?.length > 1 ? (
                          <Select
                            value={activeKehamilan?.id ? String(activeKehamilan.id) : null}
                            onValueChange={(val) => setSelectedKehamilanId(Number(val))}
                          >
                            <SelectTrigger className="w-[160px] sm:w-[180px] h-9 bg-white border-pink-200 text-pink-800 font-semibold focus:ring-pink-500/50 shadow-sm">
                              <SelectValue placeholder="Pilih Kehamilan">
                                {activeKehamilan ? `Kehamilan ke-${activeKehamilan.kehamilan_ke}` : 'Pilih Kehamilan'}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false} align="start">
                              {data.kehamilans.map((k) => (
                                <SelectItem key={k.id} value={String(k.id)}>Kehamilan ke-{k.kehamilan_ke}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="font-semibold text-pink-800 text-lg">Kehamilan ke-{activeKehamilan.kehamilan_ke}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                            {(() => {
                              if (activeKehamilan.status === 'aktif') {
                                return <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">Mengandung</Badge>;
                              }
                              if (activeKehamilan.status === 'keguguran') {
                                return <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200">Keguguran</Badge>;
                              }
                              if (activeKehamilan.status === 'lost_to_follow_up') {
                                return <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">Tidak Terpantau</Badge>;
                              }
                              // Hanya persalinan ('selesai') yang masuk masa nifas.
                              if (activeKehamilan.tanggal_selesai && calculateNifasAgeDays(activeKehamilan.tanggal_selesai) <= 42) {
                                return <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">Nifas</Badge>;
                              }
                              return <Badge variant="outline" className="bg-slate-100 text-slate-600">Selesai</Badge>;
                            })()}
                          </div>
                        </div>

                    <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 text-sm">
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                        <div className="space-y-0.5">
                          <span className="text-slate-500 text-xs">HPHT</span>
                          <p className="font-medium text-slate-800">{formatDate(activeKehamilan.hpht)}</p>
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-slate-500 text-xs">LiLA Baseline</span>
                          <p className="font-medium text-slate-800">{activeKehamilan.lila_baseline || '-'} cm</p>
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-slate-500 text-xs">BB Sebelum Hamil</span>
                          <p className="font-medium text-slate-800">{activeKehamilan.berat_badan_sebelum_hamil || '-'} kg</p>
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-slate-500 text-xs">TB Sebelum Hamil</span>
                          <p className="font-medium text-slate-800">{data?.tinggi_badan || '-'} cm</p>
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-slate-500 text-xs">Buku KIA</span>
                          <p className="font-medium text-slate-800">{activeKehamilan.kepemilikan_buku_kia == 1 ? 'Punya' : 'Tidak Punya'}</p>
                        </div>
                      </div>
                      {activeKehamilan.status !== 'aktif' && activeKehamilan.tanggal_selesai && (
                        <div className="mt-3 pt-3 border-t border-slate-200">
                          <span className="text-slate-500 text-xs">
                            {activeKehamilan.status === 'keguguran' ? 'Tanggal Keguguran: '
                              : activeKehamilan.status === 'lost_to_follow_up' ? 'Ditutup Sistem: '
                              : 'Tanggal Persalinan: '}
                          </span>
                          <span className="font-medium text-slate-800">{formatDate(activeKehamilan.tanggal_selesai)}</span>
                          {activeKehamilan.catatan && (
                            <span className="text-slate-500 text-xs ml-2">({activeKehamilan.catatan})</span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="p-4">
                      {(!activeKehamilan.kunjungans?.length && !activeKehamilan.kunjungan_nifas?.length) ? (
                        <div className="text-center py-6 text-slate-500 text-sm">
                          Belum ada kunjungan pelayanan pada episode kehamilan ini.
                        </div>
                      ) : (
                        <div className="relative border-l-2 border-pink-100 ml-4 space-y-6 pb-2">
                          {[
                            ...(activeKehamilan.kunjungans || []).map(k => ({ ...k, _type: 'bumil' })),
                            ...(activeKehamilan.kunjungan_nifas || []).map(k => ({ ...k, _type: 'nifas' }))
                          ]
                            .sort((a, b) => new Date(b.tanggal_anc || b.tanggal_kunjungan) - new Date(a.tanggal_anc || a.tanggal_kunjungan))
                            .map((kunjungan) => {
                              const isNifas = kunjungan._type === 'nifas';
                              const dateStr = isNifas ? kunjungan.tanggal_kunjungan : kunjungan.tanggal_anc;
                              const dotColor = kunjungan.status_pelayanan === 'selesai' ? (isNifas ? 'bg-purple-500' : 'bg-pink-500') : 'bg-yellow-400';
                              const hoverBorder = isNifas ? 'hover:border-purple-300' : 'hover:border-pink-300';
                              const iconColor = isNifas ? 'text-purple-600' : 'text-pink-600';

                              return (
                              <div key={`${kunjungan._type}-${kunjungan.id}`} className="relative pl-6">
                                <div className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full border-2 border-white ${dotColor}`}></div>

                                <div className={`bg-slate-50 rounded-xl border border-slate-200 p-4 ${hoverBorder} transition-colors cursor-pointer`} onClick={() => setSelectedKunjungan({ ...kunjungan, ibu_hamil: { ...data, kehamilan_aktif: activeKehamilan } })}>
                                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3 pb-3 border-b border-slate-200">
                                    <div className="flex items-center gap-2 text-slate-700">
                                      <CalendarDays className={`w-4 h-4 ${iconColor}`} />
                                      <span className="font-medium text-sm">{formatDate(dateStr)}</span>
                                      <PosyanduLainBadge kunjungan={kunjungan} posyanduSaatIniId={data?.posyandu_id} />
                                    </div>
                                    <div className="flex items-center gap-3">
                                      {getStatusBadge(kunjungan.status_pelayanan, isNifas)}
                                    </div>
                                  </div>

                                  <div className="mb-3">
                                    {isNifas ? (
                                      <p className="text-sm text-slate-700">Usia Nifas: <span className="font-medium">{activeKehamilan.tanggal_selesai ? `${calculateNifasAgeDays(activeKehamilan.tanggal_selesai, dateStr)} Hari` : '-'}</span></p>
                                    ) : (
                                      <p className="text-sm text-slate-700">Usia Kandungan: <span className="font-medium">{formatUsiaKehamilan(activeKehamilan.hpht, dateStr)}</span></p>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap gap-4 sm:gap-6">
                                    <div className="space-y-1 min-w-[120px] flex-1">
                                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                                        <Scaling className="w-3.5 h-3.5" /> Antropometri
                                      </div>
                                      <p className="text-sm text-slate-700">Berat: <span className="font-medium">{isNifas ? kunjungan.berat_badan : kunjungan.berat || '-'}</span> kg</p>
                                      <p className="text-sm text-slate-700">LiLA: <span className="font-medium">{kunjungan.lila || '-'}</span> cm</p>
                                    </div>

                                    <div className="space-y-1 min-w-[130px] flex-1">
                                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                                        <HeartPulse className="w-3.5 h-3.5" /> TTV
                                      </div>
                                      <p className="text-sm text-slate-700">Tensi: <span className="font-medium">{kunjungan.tekanan_darah || '-'}</span> mmHg</p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )})}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {selectedKunjungan && (
        !bisaMelayani ? (
          selectedKunjungan._type === 'nifas' ? (
            <ResumeKunjunganNifasDialog
              isOpen={!!selectedKunjungan}
              onClose={() => setSelectedKunjungan(null)}
              kunjungan={{
                ...selectedKunjungan,
                ibu_hamil_id: data?.id
              }}
            />
          ) : (
            <ResumeKunjunganBumilDialog
              isOpen={!!selectedKunjungan}
              onClose={() => setSelectedKunjungan(null)}
              kunjungan={{
                ...selectedKunjungan,
                ibu_hamil_id: data?.id
              }}
            />
          )
        ) : (
          selectedKunjungan._type === 'nifas' ? (
            <PelayananNifasDrawer
              isOpen={!!selectedKunjungan}
              onClose={() => setSelectedKunjungan(null)}
              kunjungan={{
                ...selectedKunjungan,
                ibu_hamil_id: data?.id
              }}
              onSuccess={() => {
                queryClient.invalidateQueries({ queryKey: ['riwayat', 'bumil', id] });
              }}
            />
          ) : (
            <PelayananBumilDrawer
              isOpen={!!selectedKunjungan}
              onClose={() => setSelectedKunjungan(null)}
              kunjungan={{
                ...selectedKunjungan,
                ibu_hamil_id: data?.id
              }}
              onSuccess={() => {
                queryClient.invalidateQueries({ queryKey: ['riwayat', 'bumil', id] });
              }}
            />
          )
        )
      )}
    </>
  );
};

export default RiwayatBumilDialog;
