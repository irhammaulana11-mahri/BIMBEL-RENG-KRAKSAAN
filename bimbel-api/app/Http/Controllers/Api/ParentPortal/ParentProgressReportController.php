<?php
namespace App\Http\Controllers\Api\ParentPortal;

use App\Http\Controllers\Controller;
use App\Http\Requests\Academic\ProgressReportRequest;
use App\Models\Academic\ClassRoom;
use App\Models\Admin\ParentModel;
use App\Services\Academic\MonthlyRecapService;
use App\Services\Academic\ProgressReportService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Perkembangan anak untuk orang tua: rekap bulanan, rapor semester yang sudah terbit, dan arsip.
 */
class ParentProgressReportController extends Controller {

    public function __construct(protected ProgressReportService $reports, protected MonthlyRecapService $recaps) {}

    public function recap(ProgressReportRequest $request) {
        [$year, $month] = $request->period();

        return response()->json([
            'success'  => true,
            'period'   => ['year' => $year, 'month' => $month, 'label' => ProgressReportService::periodLabel($year, $month)],
            'data'     => $this->recaps->forStudents($this->selectedIds($request), $year, $month),
            'children' => $this->children(),
        ]);
    }

    public function recapShow(ProgressReportRequest $request) {
        abort_unless(in_array($request->student_id, $this->childIds(), true), 404, 'Rekap tidak ditemukan.');
        [$year, $month] = $request->period();

        return response()->json([
            'success' => true,
            'data'    => $this->recaps->detail($request->student_id, ClassRoom::findOrFail($request->class_id), $year, $month),
        ]);
    }

    public function recapTrend(ProgressReportRequest $request) {
        abort_unless(in_array($request->student_id, $this->childIds(), true), 404, 'Rekap tidak ditemukan.');
        [$year, $month] = $request->period();

        return response()->json([
            'success' => true,
            'data'    => $this->recaps->trend($request->student_id, ClassRoom::findOrFail($request->class_id), $year, $month),
        ]);
    }

    public function semesterReports(Request $request) {
        return $this->published($request, 'SEMESTER');
    }

    public function archiveReports(Request $request) {
        return $this->published($request, 'MONTH');
    }

    public function showReport($id) {
        return response()->json(['success' => true, 'data' => $this->reports->findPublishedFor($this->childIds(), $id)]);
    }

    private function published(Request $request, string $type) {
        return response()->json([
            'success'  => true,
            'data'     => $this->reports->publishedFor($this->selectedIds($request), $type),
            'children' => $this->children(),
        ]);
    }

    // student_id anak orang lain menghasilkan daftar kosong, bukan semua data
    private function selectedIds(Request $request): array {
        $ids = $this->childIds();

        return $request->filled('student_id') ? array_values(array_intersect($ids, [$request->student_id])) : $ids;
    }

    private function children() {
        return $this->parent()->students()->get(['master.students.id', 'full_name'])->map(fn($s) => ['id' => $s->id, 'name' => $s->full_name]);
    }

    private function parent(): ParentModel {
        $parent = ParentModel::where('user_id', Auth::id())->first();
        abort_unless($parent, 403, 'Akun ini tidak terhubung dengan data orang tua.');
        return $parent;
    }

    private function childIds(): array {
        return $this->parent()->students()->pluck('master.students.id')->all();
    }
}
