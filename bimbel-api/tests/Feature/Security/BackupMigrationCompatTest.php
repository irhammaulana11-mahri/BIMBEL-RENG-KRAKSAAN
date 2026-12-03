<?php

namespace Tests\Feature\Security;

use App\Services\System\BackupService;
use Tests\Concerns\BuildsAuditFixtures;
use Tests\Concerns\CraftsBackupArchives;
use Tests\TestCase;

/**
 * DB-009: backup dari database yang pernah menjalankan migration lama (kini dilebur ke migration dasar) harus bisa
 * dipulihkan di instalasi baru, sedangkan backup dari versi aplikasi yang benar-benar lebih baru tetap ditolak.
 */
class BackupMigrationCompatTest extends TestCase
{
    use BuildsAuditFixtures, CraftsBackupArchives;

    protected function setUp(): void {
        parent::setUp();
        $this->buildAuditFixtures();
        $this->prepareArchiveSandbox();
        config(['backup.path' => $this->archiveWork . '/backups']);
    }

    protected function tearDown(): void {
        $this->cleanArchiveSandbox();
        parent::tearDown();
    }

    public function test_backup_dengan_migration_lama_yang_dilebur_diterima(): void {
        $legacy = config('backup.legacy_migrations');
        $this->assertCount(4, $legacy);

        $zip = $this->craftArchive($this->makeBackup(false), fn($m) => array_merge($m, ['migrations' => array_merge($legacy, $m['migrations'])]));
        $imported = app(BackupService::class)->importUpload($zip, null);

        $this->assertSame('SUCCESS', $imported->status);
    }

    public function test_tanpa_daftar_migration_lama_backup_itu_ditolak(): void {
        // Kontrol: membuktikan daftar konfigurasi itulah yang membuat backup di atas diterima
        config(['backup.legacy_migrations' => []]);
        $zip = $this->craftArchive($this->makeBackup(false), fn($m) => array_merge($m, ['migrations' => array_merge(['2026_07_30_104205_2026_xx_xx_000001_refactor_packages_table'], $m['migrations'])]));

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('lebih baru');
        app(BackupService::class)->importUpload($zip, null);
    }

    public function test_migration_tak_dikenal_lainnya_tetap_ditolak(): void {
        $zip = $this->craftArchive($this->makeBackup(false), fn($m) => array_merge($m, ['migrations' => array_merge($m['migrations'], ['2099_01_01_000000_migration_masa_depan'])]));

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('lebih baru');
        app(BackupService::class)->importUpload($zip, null);
    }
}
