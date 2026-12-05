<?php

namespace App\Http\Controllers\Api\Academic;

use App\Models\Academic\SessionActivity;
use App\Services\Academic\MaterialFileService;

use App\Http\Controllers\Controller;
use App\Models\Academic\Material;
use App\Http\Requests\Academic\MaterialRequest;
use App\Http\Resources\Academic\MaterialResource;
use Illuminate\Http\Request;

class MaterialController extends Controller {
    // Daftar materi: per kurikulum (menu Mapel) atau pustaka lintas mapel (menu Modul)
    public function index(Request $request) {
        $query = Material::query()
            ->with(['curriculum.subject.educationLevel', 'tentor.user'])
            ->withCount(['sessionActivities as usage_count']);

        if ($request->filled('curriculum_id')) {
            $query->where('curriculum_id', $request->curriculum_id);
        }

        if ($request->filled('subject_id')) {
            $query->whereHas('curriculum', fn($q) => $q->where('subject_id', $request->subject_id));
        }

        if ($request->filled('education_level_id')) {
            $query->whereHas('curriculum.subject', fn($q) => $q->where('education_level_id', $request->education_level_id));
        }

        if ($request->filled('material_type')) {
            $type = strtoupper($request->material_type);
            // 'PDF' = jenis dokumen pada data lama
            $query->whereIn('material_type', $type === 'DOCUMENT' ? ['DOCUMENT', 'PDF'] : [$type]);
        }

        if ($request->filled('status')) {
            $query->where('is_active', filter_var($request->status, FILTER_VALIDATE_BOOLEAN));
        }

        if ($request->filled('keyword')) {
            $keyword = '%' . trim($request->keyword) . '%';
            $query->where(fn($q) => $q->where('title', 'ILIKE', $keyword)
                ->orWhereHas('curriculum', fn($c) => $c->where('title', 'ILIKE', $keyword)));
        }

        // Pustaka diurutkan terbaru; per kurikulum mengikuti urutan materi
        $request->filled('curriculum_id')
            ? $query->orderBy('sort_order', 'asc')
            : $query->orderByDesc('created_at');

        $data = $query->paginate(min($request->integer('per_page', 15), 100))->withQueryString();

        return MaterialResource::collection($data)->additional([
            'summary' => [
                'total'    => Material::count(),
                'active'   => Material::where('is_active', true)->count(),
                'by_type'  => Material::selectRaw('material_type, COUNT(*) as total')->groupBy('material_type')->pluck('total', 'material_type'),
                'used'     => Material::whereHas('sessionActivities')->count(),
                // Materi yang tidak bisa dibuka siapa pun
                'without_content' => Material::whereRaw("COALESCE(file_path, '') = '' AND COALESCE(video_url, '') = '' AND COALESCE(external_url, '') = ''")->count(),
            ],
        ]);
    }

    public function store(MaterialRequest $request) {
        $data = $request->validated();
        $data['sort_order'] ??= $this->endOfChapter($data['curriculum_id']);
        $material = Material::create($data);
        return new MaterialResource($material->load(['curriculum', 'tentor.user']));
    }

    public function show(Material $material) {
        return new MaterialResource($material->load(['curriculum', 'tentor.user']));
    }

    public function update(MaterialRequest $request, Material $material) {
        $validated = $request->validated();
        // Tanpa urutan: tetap di tempatnya, atau di akhir bab tujuan bila dipindah
        if (($validated['sort_order'] ?? null) === null) {
            if ($validated['curriculum_id'] === $material->curriculum_id) unset($validated['sort_order']);
            else $validated['sort_order'] = $this->endOfChapter($validated['curriculum_id']);
        }
        $oldPath = $material->file_path;

        $material->update($validated);

        // Berkas lama dihapus SETELAH database tersimpan: bila penulisan gagal, baris tidak menunjuk berkas yang hilang
        if (!empty($validated['file_path']) && $oldPath !== $validated['file_path']) {
            MaterialFileService::delete($oldPath);
        }
        return new MaterialResource($material->fresh(['curriculum', 'tentor.user']));
    }

    private function endOfChapter(string $curriculumId): int {
        return Material::where('curriculum_id', $curriculumId)->max('sort_order') + 1;
    }

    public function toggleStatus(Material $material) {
        $material->update(['is_active' => !$material->is_active]);
        return response()->json(['message' => 'Status materi berhasil diubah.', 'is_active' => $material->is_active]);
    }

    public function destroy(Material $material) {
        // Materi yang sudah dipakai aktivitas sesi tetap disimpan agar riwayat kelas utuh
        $usage = SessionActivity::where('activityable_type', 'material')->where('activityable_id', $material->id)->count();
        if ($usage > 0) {
            return response()->json([
                'message' => "Materi sudah dipakai di {$usage} aktivitas sesi sehingga tidak dapat dihapus. Nonaktifkan materi sebagai gantinya.",
            ], 422);
        }

        $path = $material->file_path;
        $material->delete();
        // Setelah baris terhapus; berkas yang tertinggal tidak berbahaya, berkas yang hilang berbahaya
        MaterialFileService::delete($path);
        return response()->json(['message' => 'Materi berhasil dihapus.']);
    }
}