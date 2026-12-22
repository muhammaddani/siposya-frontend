<?php

use App\Models\Balita;
use App\Models\EvaluasiMpasiBalita;
use App\Models\JadwalPosyandu;
use App\Models\Nagari;
use App\Models\Posyandu;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

$kode = getenv('TA_CASE');
$db = DB::connection()->getDatabaseName();
if (! app()->environment('e2e') || ! preg_match('/(?:_e2e|_test)$/', $db)) {
    throw new RuntimeException('Fixture TA hanya boleh dibuat pada basis data e2e terisolasi.');
}
if (! in_array($kode, ['tc1', 'tc2', 'tc3'], true)) {
    throw new InvalidArgumentException('TA_CASE harus tc1, tc2, atau tc3.');
}

$fixture = DB::transaction(function () use ($kode) {
    $tanggal = now()->toDateString();
    $suffix = Str::lower(Str::random(10));
    $nagari = Nagari::query()->firstOrFail();
    $ki = User::where('username', 'koord_imunisasi')->firstOrFail();
    $kg = User::where('username', 'koord_gizi')->firstOrFail();
    $kps = User::where('username', 'kepala_puskesmas')->firstOrFail();
    $pg = User::where('username', 'gizi_1')->firstOrFail();

    $buatPosyandu = fn (string $label) => Posyandu::factory()->create([
        'nama_posyandu' => "Posyandu TA {$label} {$suffix}",
        'nagari_id' => $nagari->id,
    ]);
    $buatPengguna = function (string $label, string $role, Posyandu $posyandu) use ($suffix) {
        $user = User::factory()->create(['username' => "ta_{$label}_{$suffix}", 'role' => $role]);
        $user->posyandus()->attach($posyandu->id);

        return $user;
    };
    $buatJadwal = function (Posyandu $posyandu, string $tanggal, string $status) use ($ki, $kg, $kps, $pg) {
        $jadwal = JadwalPosyandu::create([
            'posyandu_id' => $posyandu->id,
            'tanggal_sesi' => $tanggal,
            'status' => $status,
            'status_acc' => 'disetujui',
            'dijadwalkan_oleh' => $ki->id,
            'acc_oleh' => $kps->id,
        ]);
        $mpasi = $jadwal->jadwalMonitoringMpasi()->create([
            'status_acc' => 'disetujui',
            'dijadwalkan_oleh' => $kg->id,
            'acc_oleh' => $kps->id,
        ]);
        $mpasi->petugas()->attach($pg->id);

        return [$jadwal, $mpasi];
    };

    $tujuan = $buatPosyandu(strtoupper($kode));
    $kader = $buatPengguna('kader', 'kader', $tujuan);
    $bidan = $buatPengguna('bidan', 'bidan', $tujuan);
    [$jadwal, $mpasi] = $buatJadwal($tujuan, $tanggal, 'terjadwal');

    $asal = $kode === 'tc2' ? $buatPosyandu('Asal') : $tujuan;
    $balita = Balita::factory()->create([
        'nama_anak' => 'Balita Uji '.strtoupper($kode),
        'tgl_lahir' => now()->subMonthsNoOverflow(10)->toDateString(),
        'nagari_id' => $nagari->id,
        'posyandu_id' => $asal->id,
    ]);
    $sasaran = ['id' => $balita->id, 'nama' => $balita->nama_anak, 'nik' => $balita->nik, 'umur' => 10];

    if ($kode === 'tc2') {
        $bidanAsal = $buatPengguna('asal', 'bidan', $asal);
        // Pada hari pertama triwulan, evaluasi asal terjadi lebih awal pada hari yang sama.
        $tanggalAsal = max(now()->startOfQuarter()->toDateString(), now()->subDay()->toDateString());
        [, $mpasiAsal] = $buatJadwal($asal, $tanggalAsal, 'selesai');
        EvaluasiMpasiBalita::create([
            'balita_id' => $balita->id,
            'jadwal_mpasi_id' => $mpasiAsal->id,
            'tanggal_monitoring' => $tanggalAsal,
            'created_by' => $pg->id,
            'asi' => true,
            'mpasi_sereal' => true,
        ]);
        $sasaran += [
            'posyandu_asal_id' => $asal->id,
            'posyandu_asal' => $asal->nama_posyandu,
            'bidan_asal' => $bidanAsal->username,
            'evaluasi_sebelumnya' => $tanggalAsal,
            'jumlah_evaluasi' => 1,
        ];
    }

    return [
        'tanggal' => $tanggal,
        'jadwal_id' => $jadwal->id,
        'jadwal_mpasi_id' => $mpasi->id,
        'posyandu_id' => $tujuan->id,
        'posyandu' => $tujuan->nama_posyandu,
        'kader' => $kader->username,
        'bidan' => $bidan->username,
        $kode => $sasaran,
    ];
});

echo 'JSON:'.json_encode($fixture, JSON_THROW_ON_ERROR).PHP_EOL;
