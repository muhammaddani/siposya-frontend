<?php

/*
 * Membaca file hasil ekspor (path di env TA_FILE) dan template resmi (env TA_TEMPLATE), lalu
 * mencetak JSON:{...}: judul kolom, apakah sama dengan template, jumlah baris, dan baris milik
 * NIK di env TA_NIK (bila ada).
 */

use PhpOffice\PhpSpreadsheet\IOFactory;

$baris = IOFactory::load(getenv('TA_FILE'))->getActiveSheet()->toArray(null, false, false, false);
$judul = $baris[0];
$judulTemplate = array_values(array_filter(
    IOFactory::load(getenv('TA_TEMPLATE'))->getSheet(0)->toArray(null, false, false, false)[0],
    fn ($v) => $v !== null && $v !== ''
));
$nik = getenv('TA_NIK') ?: null;
$milikNik = null;
foreach (array_slice($baris, 1) as $r) {
    if ($nik && in_array($nik, $r, true)) {
        $milikNik = array_combine($judul, $r);
    }
}

echo 'JSON:'.json_encode([
    'judul' => $judul,
    'sama_dengan_template' => $judul === $judulTemplate,
    'jumlah_kolom' => count($judul),
    'jumlah_baris_data' => count($baris) - 1,
    'baris_nik' => $milikNik,
], JSON_UNESCAPED_UNICODE).PHP_EOL;
