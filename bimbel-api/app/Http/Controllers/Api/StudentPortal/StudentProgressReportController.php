<?php
namespace App\Http\Controllers\Api\StudentPortal;

use App\Http\Controllers\Controller;
use App\Http\Requests\Academic\ProgressReportRequest;
use App\Models\Academic\ClassRoom;
use App\Models\Admin\Student;
use App\Services\Academic\MonthlyRecapService;
use App\Services\Academic\ProgressReportService;
use Illuminate\Support\Facades\Auth;

/**
 * Perkembangan milik siswa sendiri: rekap bulanan, rapor semester yang sudah terbit, dan arsip.
 */
class StudentProgressReportController extends Controller {

    public function __construct(protected ProgressReportService $reports, protected MonthlyRecapService $recaps) {}

    public function recap(ProgressReportRequest $request) {
        [$year, $month] = $request->period();

        return response()->json([
            'success' => true,
            'period'  => ['year' => $year, 'month' => $month, 'label' => ProgressReportService::periodLabel($year, $month)],
            'data'    => $this->recaps->forStudents([$this->student()->id], $year, $month),
        ]);
    }

    public function recapShow(ProgressReportRequest $request) {
        [$year, $month] = $request->period();

        return response()->json([
            'success' => true,
            'data'    => $this->recaps->detail($this->student()->id, ClassRoom::findOrFail($request->class_id), $year, $month),
        ]);
    }

    public function recapTrend(ProgressReportRequest $request) {
        [$year, $month] = $request->period();

        return response()->json([
            'success' => true,
            'data'    => $this->recaps->trend($this->student()->id, ClassRoom::findOrFail($request->class_id), $year, $month),
        ]);
    }

    public function semesterReports() {
        return response()->json(['success' => true, 'data' => $this->reports->publishedFor([$this->student()->id], 'SEMESTER')]);
    }

    public function archiveReports() {
        return response()->json(['success' => true, 'data' => $this->reports->publishedFor([$this->student()->id], 'MONTH')]);
    }

    public function showReport($id) {
        return response()->json(['success' => true, 'data' => $this->reports->findPublishedFor([$this->student()->id], $id)]);
    }

    private function student(): Student {
        $student = Student::where('user_id', Auth::id())->first();
        abort_unless($student, 403, 'Akun ini tidak terhubung dengan data siswa.');
        return $student;
    }
}
