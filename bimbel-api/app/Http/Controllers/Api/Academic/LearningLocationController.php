<?php

namespace App\Http\Controllers\Api\Academic;

use App\Support\SafeDelete;
use App\Http\Controllers\Controller;
use App\Services\Admin\MasterOverviewService;
use App\Http\Requests\Academic\LearningLocationRequest;
use App\Http\Resources\Academic\LearningLocationResource;
use App\Models\Academic\LearningLocation;
use App\Models\Academic\Schedule;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\Eloquent\Builder;

class LearninglocationController extends Controller {
    public function summary() {
        $total = LearningLocation::count();
        $active = LearningLocation::where('is_active', true)->count();
        $inactive = LearningLocation::where('is_active', false)->count();

        // Total kelas yang terikat di lokasi aktif
        $totalClasses = DB::table('academic.classes')
            ->join('academic.learning_locations', 'academic.learning_locations.id', '=', 'academic.classes.learning_location_id')
            ->where('academic.learning_locations.is_active', true)
            ->count();

        return response()->json([
            'success' => true,
            'data' => [
                'total'         => $total,
                'active'        => $active,
                'inactive'      => $inactive,
                'total_classes' => $totalClasses,
            ]
        ]);
    }

    public function index(Request $request) {
        // select() dulu supaya kolom tambahan dari withUsageCounts tidak menggantikan kolom tabel
        $query = LearningLocation::query()->select('academic.learning_locations.*')->withUsageCounts();

        // Keyword Search
        if ($request->filled('keyword')) {
            $keyword = trim($request->keyword);
            $query->where(function (Builder $q) use ($keyword) {
                $q->where('code', 'ILIKE', "%{$keyword}%")
                  ->orWhere('location_name', 'ILIKE', "%{$keyword}%")
                  ->orWhere('address', 'ILIKE', "%{$keyword}%");
            });
        }

        // Status Filter
        if ($request->filled('status')) {
            $status = filter_var($request->status, FILTER_VALIDATE_BOOLEAN);
            $query->where('is_active', $status);
        }

        $perPage = $request->integer('per_page', 10);
        $locations = $query->latest()->paginate($perPage)->withQueryString();

        return LearningLocationResource::collection($locations);
    }

    public function store(LearningLocationRequest $request) {
        $location = LearningLocation::create($request->validated());
        return new LearningLocationResource($location);
    }

    public function show(LearningLocation $location) {
        $location->load([
            'schedules' => function ($q) {
                $q->with(['subject', 'classroom', 'tentor.user'])
                  ->where('is_active', true);
            }
        ])->loadCount(['schedules']);

        $usage = LearningLocation::query()->select('id')->withUsageCounts()->findOrFail($location->id);
        $location->classes_count = $usage->classes_count;
        $location->active_schedules_count = $usage->active_schedules_count;

        return new LearningLocationResource($location);
    }

    public function update(LearningLocationRequest $request, LearningLocation $location) {
        $location->update($request->validated());

        return new LearningLocationResource(
            $location->fresh()->loadCount('schedules')
        );
    }

    public function toggleStatus(LearningLocation $location) {
        $location->update(['is_active' => !$location->is_active]);

        return response()->json([
            'success'   => true,
            'message'   => 'Status lokasi berhasil diperbarui.',
            'is_active' => $location->is_active,
        ]);
    }

    public function destroy(LearningLocation $location) {
        if ($location->schedules()->exists()) {
            return response()->json([
                'message' => 'Gagal menghapus! Lokasi masih digunakan pada jadwal belajar aktif.',
            ], 422);
        }

        SafeDelete::run(fn() => $location->delete(), 'Lokasi masih dipakai oleh kelas atau sesi belajar sehingga tidak dapat dihapus. Nonaktifkan lokasi sebagai gantinya.');

        return response()->json([
            'message' => 'Lokasi belajar berhasil dihapus.',
        ]);
    }

    // GET: Data drawer detail dari relasi kelas, jadwal, sesi & absensi
    public function overview(LearningLocation $location, MasterOverviewService $overview) {
        return response()->json(['data' => $overview->location($location)]);
    }
}
