<?php

namespace Tests\Feature\Security;

use App\Services\System\BackupService;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\Concerns\CraftsBackupArchives;
use Tests\TestCase;
use ZipArchive;

/**
 * BE-008: restore tidak boleh memasang berkas skrip/konfigurasi ke folder upload, dan arsip yang diubah setelah dibuat
 * (berkas tambahan, hilang, atau isi berbeda) harus ditolak sebelum database disentuh.
 * performRestore() sendiri tidak dijalankan di sini (ia men-drop schema saat test membuka transaksi); jalur sungguhannya
 * diuji manual di database terpisah (lihat audit/backend/reports/08-backup-recovery.md).
 */
class BackupRestoreSafetyTest extends TestCase
{
    use BuildsAuditFixtures, CraftsBackupArchives;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->prepareArchiveSandbox(
            ['.gitignore' => "*\n!.gitignore\n", 'materials/soal.pdf' => 'pdf-dummy'],
            ['.gitignore' => "*\n!.gitignore\n", 'banner/a.jpg' => 'jpg-dummy', 'general/b.png' => 'png-dummy'],
        );
        config(['backup.path' => $this->archiveWork . '/backups']);
    }

    protected function tearDown(): void {
        $this->cleanArchiveSandbox();
        parent::tearDown();
    }

    private function import(string $zip) {
        return app(BackupService::class)->importUpload($zip, null);
    }

    // ----- backup normal tetap lolos (termasuk .gitignore yang ada di setiap backup nyata)

    public function test_backup_normal_dengan_gitignore_lolos_verifikasi(): void {
        $backup = $this->makeBackup();
        $check = app(BackupService::class)->verify($backup);

        $this->assertSame(5, $check['manifest']['files']['private'] + $check['manifest']['files']['public']);
        $this->assertContains('5 berkas cocok dengan manifest', array_column($check['checks'], 'detail'));
    }

    public function test_backup_baru_mencatat_checksum_setiap_berkas_dari_isi_arsip(): void {
        $backup = $this->makeBackup();
        $zip = new ZipArchive(); $zip->open($backup->path(), ZipArchive::RDONLY);
        $manifest = json_decode($zip->getFromName('manifest.json'), true);

        $this->assertSame(hash('sha256', 'pdf-dummy'), $manifest['file_checksums']['files/private/materials/soal.pdf']);
        $this->assertSame(hash('sha256', 'jpg-dummy'), $manifest['file_checksums']['files/public/banner/a.jpg']);
        $this->assertCount(5, $manifest['file_checksums']);
        // Daftar panjang itu tidak ikut disimpan di kolom manifest database
        $this->assertArrayNotHasKey('file_checksums', $backup->fresh()->manifest);
        $zip->close();
    }

    public function test_backup_tanpa_berkas_mencatat_daftar_kosong(): void {
        $backup = $this->makeBackup(false);
        $zip = new ZipArchive(); $zip->open($backup->path(), ZipArchive::RDONLY);
        $manifest = json_decode($zip->getFromName('manifest.json'), true);
        $this->assertSame([], $manifest['file_checksums']);
        $zip->close();
    }

    // ----- berkas yang dapat dieksekusi

    public static function berkasBerbahaya(): array {
        return [
            'php'                 => ['files/public/shell.php'],
            'php di subfolder'    => ['files/public/banner/x/y.php'],
            'huruf besar'         => ['files/public/Shell.PHP'],
            'phtml'               => ['files/public/a.phtml'],
            'phar'                => ['files/private/a.phar'],
            'php5'                => ['files/public/a.php5'],
            'ekstensi ganda'      => ['files/public/foto.php.jpg'],
            'htaccess'            => ['files/public/.htaccess'],
            'user.ini'            => ['files/public/banner/.user.ini'],
            'env tersembunyi'     => ['files/private/.env'],
            'skrip shell'         => ['files/private/a.sh'],
        ];
    }

    #[DataProvider('berkasBerbahaya')]
    public function test_arsip_dengan_berkas_berbahaya_ditolak_saat_verifikasi(string $entry): void {
        $zip = $this->craftArchive($this->makeBackup(), null, [$entry => '<?php echo 1;']);

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('dapat dieksekusi');
        $this->import($zip);
    }

    public static function berkasBiasa(): array {
        return [['a.jpg'], ['materi.pdf'], ['catatan.txt'], ['video.mp4'], ['slide.pptx'], ['.gitignore'], ['.gitkeep'], ['phpunit-catatan.txt'], ['nama.phpx.txt']];
    }

    #[DataProvider('berkasBiasa')]
    public function test_nama_berkas_biasa_tidak_dianggap_berbahaya(string $name): void {
        $this->assertFalse(BackupService::isExecutableUpload("files/public/sub/$name"), $name);
    }

    // ----- kecocokan dengan manifest

    public function test_berkas_tambahan_yang_tidak_ada_di_manifest_ditolak(): void {
        $zip = $this->craftArchive($this->makeBackup(), null, ['files/public/tambahan.txt' => 'tidak tercatat']);

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('tidak tercatat di manifest');
        $this->import($zip);
    }

    public function test_berkas_yang_tercatat_tetapi_hilang_ditolak(): void {
        $zip = $this->craftArchive($this->makeBackup(), function ($m) {
            $m['file_checksums']['files/public/hilang.jpg'] = hash('sha256', 'x');
            return $m;
        });

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('kehilangan');
        $this->import($zip);
    }

    public function test_backup_lama_tanpa_checksum_per_berkas_tetap_diterima(): void {
        $zip = $this->craftArchive($this->makeBackup(), function ($m) {
            unset($m['file_checksums']);
            return $m;
        });

        $imported = $this->import($zip);
        $this->assertSame('SUCCESS', $imported->status);
    }

    public function test_isi_berkas_yang_diubah_terdeteksi_sebelum_restore(): void {
        $service = app(BackupService::class);
        $backup = $this->makeBackup();
        $tampered = $this->craftArchive($backup, null, [], ['files/private/materials/soal.pdf' => 'ISI-DIGANTI']);

        $zip = new ZipArchive(); $zip->open($tampered, ZipArchive::RDONLY);
        $manifest = json_decode($zip->getFromName('manifest.json'), true);
        $dir = $this->archiveWork . '/extract';
        $entries = [];
        for ($i = 0; $i < $zip->numFiles; $i++) if (str_starts_with($zip->getNameIndex($i), 'files/')) $entries[] = $zip->getNameIndex($i);
        $zip->extractTo($dir, $entries);
        $zip->close();

        // Verifikasi nama lolos (jumlah & nama sama), tetapi isi berbeda harus tertangkap oleh pencocokan saat restore
        $this->assertSame('SUCCESS', $this->import($tampered)->status);
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('tidak cocok dengan manifest');
        $service->assertExtractedFilesMatchManifest($dir, $entries, $manifest);
    }

    public function test_isi_berkas_yang_utuh_lolos_pencocokan(): void {
        $backup = $this->makeBackup();
        $zip = new ZipArchive(); $zip->open($backup->path(), ZipArchive::RDONLY);
        $manifest = json_decode($zip->getFromName('manifest.json'), true);
        $dir = $this->archiveWork . '/extract-ok';
        $entries = [];
        for ($i = 0; $i < $zip->numFiles; $i++) if (str_starts_with($zip->getNameIndex($i), 'files/')) $entries[] = $zip->getNameIndex($i);
        $zip->extractTo($dir, $entries);
        $zip->close();

        app(BackupService::class)->assertExtractedFilesMatchManifest($dir, $entries, $manifest);
        $this->assertTrue(true);
    }
}
