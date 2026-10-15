<?php

/*
 * Prasyarat pengujian TA, dijalankan lewat `artisan tinker --env=e2e` (DB e2e hasil seeder,
 * BUKAN DB dev). Memilih data dari seeder lalu mencetak JSON:{...} untuk spec Playwright.
 *
 * Satu-satunya perubahan langsung ke DB: tanggal sesi dipindah ke hari ini (teknik yang sama
 * dengan e2e `geserTanggalSesiKeHariIni`), karena API menolak membuat sesi pada tanggal yang
 * sudah dipakai dan sesi seeder jatuh di akhir pekan.
 */

use App\Models\Balita;
use App\Models\EvaluasiMpasiBalita;
use App\Models\JadwalPosyandu;
use App\Models\KunjunganBalita;
use App\Models\User;
use Carbon\Carbon;

$hariIni = now()->toDateString();
$akhirTriwulan = now()->endOfQuarter()->toDateString();
$umur = fn ($tglLahir) => (int) Carbon::parse($tglLahir)->diffInMonths(now());

$userPosyandu = fn (int $pid, string $role) => User::where('role', $role)
    ->whereHas('posyandus', fn ($q) => $q->where('posyandus.id', $pid))->orderBy('id')->value('username');
$awalTriwulan = now()->startOfQuarter()->toDateString();

// 1. Sesi mendatang dalam triwulan ini, disetujui, dengan jadwal MPASI disetujui. Dipilih sesi
//    pertama yang punya kedua kandidat balita (langkah 2 & 3).
$kandidatSesi = JadwalPosyandu::withoutGlobalScopes()
    ->where('status', 'terjadwal')->where('status_acc', 'disetujui')
    ->whereDate('tanggal_sesi', '>', $hariIni)->whereDate('tanggal_sesi', '<=', $akhirTriwulan)
    ->whereHas('jadwalMonitoringMpasi', fn ($q) => $q->where('status_acc', 'disetujui'))
    ->orderBy('tanggal_sesi')->orderBy('id')->get();

$jadwal = $tc1 = $evaluasi = null;
foreach ($kandidatSesi as $sesi) {
    // 2. TC1: balita posyandu ini, usia 6-23 bulan (paling dekat 10 bulan), belum dievaluasi
    //    MPASI triwulan ini.
    $tc1 = Balita::withoutGlobalScopes()->where('posyandu_id', $sesi->posyandu_id)->get()
        ->filter(fn ($b) => $umur($b->tgl_lahir) >= 6 && $umur($b->tgl_lahir) <= 22
            && ! EvaluasiMpasiBalita::where('balita_id', $b->id)->whereDate('tanggal_monitoring', '>=', $awalTriwulan)->exists())
        ->sortBy(fn ($b) => [abs($umur($b->tgl_lahir) - 10), $b->id])->first();

    // 3. TC2: balita posyandu LAIN yang sudah dievaluasi MPASI triwulan ini (sebelum hari ini),
    //    masih berusia 6-22 bulan; akan dimutasi ke posyandu sesi ini.
    $evaluasi = EvaluasiMpasiBalita::with('balita')
        ->whereDate('tanggal_monitoring', '>=', $awalTriwulan)
        ->whereDate('tanggal_monitoring', '<', $hariIni)->orderBy('id')->get()
        ->first(fn ($e) => $e->balita && $e->balita->posyandu_id !== $sesi->posyandu_id
            && $umur($e->balita->tgl_lahir) >= 6 && $umur($e->balita->tgl_lahir) <= 22);

    if ($tc1 && $evaluasi && $userPosyandu($sesi->posyandu_id, 'kader') && $userPosyandu($sesi->posyandu_id, 'bidan')) {
        $jadwal = $sesi;
        break;
    }
}
if (! $jadwal) {
    throw new RuntimeException('Tidak ada sesi mendatang ber-MPASI di triwulan ini dengan kandidat balita TC1/TC2. Jalankan ulang seeder.');
}

// Baru sekarang tanggal sesi digeser ke hari ini (setelah semua kandidat pasti ada).
$posyanduId = $jadwal->posyandu_id;
$tanggalAsli = $jadwal->tanggal_sesi->toDateString();
$jadwal->update(['tanggal_sesi' => $hariIni]);
$tc2 = $evaluasi->balita;

echo 'JSON:'.json_encode([
    'tanggal' => $hariIni,
    'jadwal_id' => $jadwal->id,
    'jadwal_tanggal_asli' => $tanggalAsli,
    'posyandu_id' => $posyanduId,
    'posyandu' => $jadwal->posyandu->nama_posyandu,
    'kader' => $userPosyandu($posyanduId, 'kader'),
    'bidan' => $userPosyandu($posyanduId, 'bidan'),
    'tc1' => ['id' => $tc1->id, 'nama' => $tc1->nama_anak, 'nik' => $tc1->nik, 'umur' => $umur($tc1->tgl_lahir)],
    'tc2' => [
        'id' => $tc2->id, 'nama' => $tc2->nama_anak, 'nik' => $tc2->nik, 'umur' => $umur($tc2->tgl_lahir),
        'posyandu_asal_id' => $tc2->posyandu_id,
        'posyandu_asal' => $tc2->posyandu?->nama_posyandu,
        'bidan_asal' => $userPosyandu($tc2->posyandu_id, 'bidan'),
        'evaluasi_sebelumnya' => $evaluasi->tanggal_monitoring->toDateString(),
        'jumlah_evaluasi' => EvaluasiMpasiBalita::where('balita_id', $tc2->id)->count(),
    ],
]).PHP_EOL;
