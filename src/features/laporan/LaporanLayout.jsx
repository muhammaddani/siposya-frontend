import { useState, useEffect, useMemo } from 'react';
import { Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import api from '@/lib/axios';
import { pesanErrorApiBlob } from '@/lib/utils';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { usePosyandu } from '@/hooks/useMasterData';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const exportFormats = [
  {
    id: 'format-1',
    title: 'Format 1: Identitas Balita',
    description: 'Data master identitas balita dan orang tua sesuai format e-PPGBM.',
    endpoint: '/export/eppgbm/format-1-balita-identitas',
    color: 'border-blue-500',
    bg: 'bg-blue-50',
    text: 'text-blue-700'
  },
  {
    id: 'format-2',
    title: 'Format 2: Pengukuran Balita',
    description: 'Data hasil penimbangan dan pengukuran antropometri bulanan balita.',
    endpoint: '/export/eppgbm/format-2-balita-ukur',
    color: 'border-teal-500',
    bg: 'bg-teal-50',
    text: 'text-teal-700'
  },
  {
    id: 'format-3',
    title: 'Format 3: Monitoring MPASI',
    description: 'Data konsumsi MPASI per kelompok makanan dan intervensi gizi balita usia 6-23 bulan.',
    endpoint: '/export/eppgbm/format-3-balita-mpasi',
    color: 'border-orange-500',
    bg: 'bg-orange-50',
    text: 'text-orange-700'
  },
  {
    id: 'format-4',
    title: 'Format 4: Identitas Bumil',
    description: 'Data master identitas ibu hamil terdaftar.',
    endpoint: '/export/eppgbm/format-4-bumil-identitas',
    color: 'border-purple-500',
    bg: 'bg-purple-50',
    text: 'text-purple-700'
  },
  {
    id: 'format-5',
    title: 'Format 5: Pemeriksaan Bumil ANC',
    description: 'Data pemeriksaan kehamilan (ANC) bulanan ibu hamil.',
    endpoint: '/export/eppgbm/format-5-bumil-anc',
    color: 'border-pink-500',
    bg: 'bg-pink-50',
    text: 'text-pink-700'
  },
  {
    id: 'format-6',
    title: 'Format 6: Pengukuran PNC Ibu Nifas',
    description: 'Data pemeriksaan dan pemantauan nifas (PNC).',
    endpoint: '/export/eppgbm/format-6-nifas',
    color: 'border-indigo-500',
    bg: 'bg-indigo-50',
    text: 'text-indigo-700'
  }
];

const LaporanLayout = () => {
  const { user } = useAuth();
  const { data: masterPosyandus = [], isLoading: isLoadingPosyandu } = usePosyandu();
  const [downloadingId, setDownloadingId] = useState(null);

  // State untuk dropdown filter
  const [selectedPosyanduId, setSelectedPosyanduId] = useState(null);
  const [posyanduError, setPosyanduError] = useState(false);

  const d = new Date();
  const [selectedBulan, setSelectedBulan] = useState(d.getMonth() + 1);
  const [selectedTahun, setSelectedTahun] = useState(d.getFullYear());

  // Load master data handled by usePosyandu hook automatically

  // Daftar posyandu diturunkan langsung (bukan state + effect): default `= []` dari query yang
  // belum selesai adalah array baru tiap render, sehingga setState di effect memicu loop render.
  const posyanduList = useMemo(() => {
    const isGlobalRole = ['admin', 'kepala_puskesmas', 'koordinator_imunisasi', 'koordinator_gizi', 'petugas_gizi'].includes(user?.role);
    return isGlobalRole ? masterPosyandus : (user?.posyandus ?? []);
  }, [user?.role, user?.posyandus, masterPosyandus]);

  // Pilih otomatis bila hanya ada satu posyandu.
  useEffect(() => {
    if (posyanduList.length === 1 && !selectedPosyanduId) {
      setSelectedPosyanduId(posyanduList[0].id.toString());
    }
  }, [posyanduList, selectedPosyanduId]);

  const handleDownload = async (format) => {
    const isGlobalRole = ['admin', 'kepala_puskesmas', 'koordinator_imunisasi', 'koordinator_gizi', 'petugas_gizi'].includes(user?.role);
    if ((isGlobalRole || posyanduList.length > 1) && !selectedPosyanduId) {
      setPosyanduError(true);
      toast.error('Silakan pilih Posyandu terlebih dahulu.');
      return;
    }

    setDownloadingId(format.id);
    toast.info(`Mempersiapkan unduhan ${format.title}...`);

    try {
      const response = await api.get(format.endpoint, {
        params: {
          bulan: selectedBulan,
          tahun: selectedTahun,
          ...(selectedPosyanduId ? { posyandu_id: selectedPosyanduId } : {})
        },
        responseType: 'blob' // Penting untuk mengunduh file biner (Excel)
      });

      // Nama file dari header Content-Disposition (di-expose CORS oleh BE). Cadangan tetap memuat
      // nomor format, posyandu, dan periode agar unduhan bulanan bisa dibedakan.
      const namaPosyandu = posyanduList.find(p => String(p.id) === String(selectedPosyanduId))?.nama_posyandu;
      const periode = `${selectedTahun}-${String(selectedBulan).padStart(2, '0')}`;
      let filename = `ePPGBM_${format.id.replace('-', '')}_${(namaPosyandu || 'semua_posyandu').replace(/\s+/g, '_')}_${periode}.xlsx`;
      const disposition = response.headers['content-disposition'];
      if (disposition && disposition.indexOf('attachment') !== -1) {
        const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition);
        if (matches != null && matches[1]) {
          filename = matches[1].replace(/['"]/g, '');
        }
      }

      // Buat Blob URL
      const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);

      // Buat elemen link tersembunyi untuk trigger download
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();

      // Bersihkan DOM dan Blob
      link.parentNode.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(url), 100);

      toast.success(`${format.title} berhasil diunduh!`);
    } catch (error) {
      // Body error unduhan berupa Blob; dibaca agar alasan dari BE terlihat (mis. "Anda belum
      // ditugaskan ke Posyandu manapun."), bukan sekadar "Hubungi administrator".
      const alasan = await pesanErrorApiBlob(error, 'Terjadi kesalahan pada server. Hubungi administrator.');
      toast.error(`Gagal mengunduh ${format.title}: ${alasan}`);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Ekspor Laporan</h1>
        <p className="text-sm text-slate-500 mt-1 hidden md:block">
          Unduh laporan bulanan Posyandu sesuai standar format Excel Sistem Informasi Gizi Terpadu (e-PPGBM) Kementerian Kesehatan RI.
        </p>
      </div>



      <div className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 shadow-sm space-y-5">
        {/* Filter Laporan */}
        <div className="flex flex-col sm:flex-row flex-wrap gap-4 items-end">
          <div className="space-y-1 w-full sm:w-auto sm:flex-1 min-w-[200px]">
            <Label className="text-slate-600 text-xs">Pilih Posyandu</Label>
            <Select
              value={selectedPosyanduId ? String(selectedPosyanduId) : null}
              onValueChange={(val) => {
                setSelectedPosyanduId(val);
                setPosyanduError(false);
              }}
              disabled={posyanduList.length <= 1 || isLoadingPosyandu}
            >
              <SelectTrigger className="h-8 w-full bg-white focus:ring-teal-500">
                <SelectValue placeholder={(posyanduList.length === 0 || isLoadingPosyandu) ? "Memuat..." : "Pilih Posyandu"}>
                  {(val) => {
                    if (!val) return (posyanduList.length === 0 || isLoadingPosyandu) ? "Memuat..." : "Pilih Posyandu";
                    return posyanduList.find(p => String(p.id) === val)?.nama_posyandu || 'Pilih Posyandu';
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} align="start">
                {posyanduList.map(p => (
                  <SelectItem key={p.id} value={String(p.id)}>{p.nama_posyandu}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {posyanduError && <span className="text-xs font-medium text-red-500 mt-1 block">Posyandu wajib dipilih</span>}
          </div>
          <div className="flex flex-row gap-3 w-full sm:w-auto sm:flex-1">
            <div className="space-y-1 flex-1 min-w-0 sm:min-w-[120px]">
              <Label className="text-slate-600 text-xs">Bulan</Label>
              <Select
                value={String(selectedBulan)}
                onValueChange={(val) => setSelectedBulan(Number(val))}
              >
                <SelectTrigger className="h-8 w-full bg-white focus:ring-teal-500">
                  <SelectValue placeholder="Pilih Bulan">
                    {(val) => {
                      if (!val) return 'Pilih Bulan';
                      const months = [
                        { v: 1, l: 'Januari' }, { v: 2, l: 'Februari' }, { v: 3, l: 'Maret' },
                        { v: 4, l: 'April' }, { v: 5, l: 'Mei' }, { v: 6, l: 'Juni' },
                        { v: 7, l: 'Juli' }, { v: 8, l: 'Agustus' }, { v: 9, l: 'September' },
                        { v: 10, l: 'Oktober' }, { v: 11, l: 'November' }, { v: 12, l: 'Desember' },
                      ];
                      return months.find(m => String(m.v) === val)?.l || 'Pilih Bulan';
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="start">
                  {[
                    { v: 1, l: 'Januari' }, { v: 2, l: 'Februari' }, { v: 3, l: 'Maret' },
                    { v: 4, l: 'April' }, { v: 5, l: 'Mei' }, { v: 6, l: 'Juni' },
                    { v: 7, l: 'Juli' }, { v: 8, l: 'Agustus' }, { v: 9, l: 'September' },
                    { v: 10, l: 'Oktober' }, { v: 11, l: 'November' }, { v: 12, l: 'Desember' },
                  ].map(m => (
                    <SelectItem key={m.v} value={String(m.v)}>{m.l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1 flex-1 min-w-0 sm:min-w-[100px]">
              <Label className="text-slate-600 text-xs">Tahun</Label>
              <input
                type="number"
                value={selectedTahun}
                onChange={(e) => setSelectedTahun(Number(e.target.value))}
                className="flex h-8 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {exportFormats.map((format) => (
            <Card key={format.id} className={`border-l-4 ${format.color} hover:shadow-md transition-shadow`}>
              <CardHeader className="p-4 pb-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className={`p-1.5 rounded-md ${format.bg} ${format.text} shrink-0`}>
                    <FileSpreadsheet className="h-4 w-4" />
                  </div>
                  <CardTitle className="text-sm">{format.title}</CardTitle>
                </div>
                <CardDescription className="text-xs">{format.description}</CardDescription>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <Button
                  size="sm"
                  onClick={() => handleDownload(format)}
                  disabled={downloadingId === format.id}
                  className="w-full bg-slate-900 hover:bg-slate-800"
                >
                  {downloadingId === format.id ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" />
                      Unduh Excel
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LaporanLayout;
