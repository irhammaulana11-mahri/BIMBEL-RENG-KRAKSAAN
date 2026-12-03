<?php

namespace Tests\Concerns;

use App\Models\Admin\User;
use App\Models\System\Backup;
use App\Services\System\BackupService;
use Illuminate\Support\Facades\File;
use ZipArchive;

/**
 * Membuat backup sungguhan di database uji lalu memodifikasi arsipnya (manifest, entri berkas) untuk menguji verifikasi.
 * Folder upload diarahkan ke direktori sementara sehingga folder storage/ yang asli tidak pernah dibaca atau ditimpa.
 */
trait CraftsBackupArchives
{
    protected string $archiveWork = '';

    protected function prepareArchiveSandbox(array $privateFiles = [], array $publicFiles = []): void {
        $this->archiveWork = storage_path('framework/testing/archive-' . uniqid());
        foreach (['private' => $privateFiles, 'public' => $publicFiles] as $name => $files) {
            File::ensureDirectoryExists("{$this->archiveWork}/$name");
            foreach ($files as $rel => $content) {
                File::ensureDirectoryExists(dirname("{$this->archiveWork}/$name/$rel"));
                file_put_contents("{$this->archiveWork}/$name/$rel", $content);
            }
        }
        config(['backup.directories' => ['private' => "{$this->archiveWork}/private", 'public' => "{$this->archiveWork}/public"]]);
        $this->actingAs(User::findOrFail($this->f['super']));
    }

    protected function cleanArchiveSandbox(): void {
        if ($this->archiveWork) File::deleteDirectory($this->archiveWork);
    }

    protected function makeBackup(bool $withFiles = true): Backup {
        $service = app(BackupService::class);
        $backup = $service->run($service->start('MANUAL', $withFiles, null));
        $this->assertSame('SUCCESS', $backup->status, (string) $backup->error_message);
        return $backup;
    }

    /**
     * Salin arsip dengan manifest yang diubah dan/atau entri tambahan, lalu kembalikan path berkas baru.
     *
     * @param callable(array): array|null $manifest  mengubah manifest
     * @param array<string, string>       $extra     nama entri => isi
     * @param array<string, string>       $replace   nama entri => isi pengganti
     */
    protected function craftArchive(Backup $source, ?callable $manifest = null, array $extra = [], array $replace = []): string {
        $in = new ZipArchive();
        $in->open($source->path(), ZipArchive::RDONLY);
        $target = $this->archiveWork . '/crafted-' . uniqid() . '.zip';
        File::ensureDirectoryExists($this->archiveWork);
        $out = new ZipArchive();
        $out->open($target, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        for ($i = 0; $i < $in->numFiles; $i++) {
            $name = $in->getNameIndex($i);
            if (str_ends_with($name, '/')) { $out->addEmptyDir($name); continue; }
            $data = $in->getFromIndex($i);
            if ($name === 'manifest.json' && $manifest) $data = json_encode($manifest(json_decode($data, true)), JSON_UNESCAPED_SLASHES);
            if (isset($replace[$name])) $data = $replace[$name];
            $out->addFromString($name, $data);
        }
        foreach ($extra as $name => $data) $out->addFromString($name, $data);
        $out->close();
        $in->close();
        return $target;
    }
}
