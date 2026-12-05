<?php
namespace App\Http\Controllers\Api\Academic;

use App\Http\Controllers\Controller;
use App\Http\Requests\Academic\ProgressReportRequest;
use App\Models\Academic\ClassRoom;
use App\Models\Academic\ProgressReport;
use App\Models\Admin\Student;
use App\Services\Academic\DevelopmentTemplate;
use App\Services\Academic\MonthlyRecapService;
use App\Services\Academic\ProgressReportService;
use App\Services\Academic\SemesterReportService;
use Illuminate\Http\Request;

/**
 * Perkembangan siswa (Admin): rekap bulanan, rapor semester, dan arsip rapor bulanan lama.
 */
class ProgressReportController extends Controller {

    public function __construct(
        protected ProgressReportService $reports,
        protected MonthlyRecapService $recaps,
        protected SemesterReportService $semesters,
    ) {}

    // GET: Daftar rekap satu bulan
    public function recap(ProgressReportRequest $request) {
        [$year, $month] = $request->period();
        $result = $this->recaps->list($year, $month, $request->only(['education_level', 'class_id', 'subject_id', 'keyword']));

        return response()->json(['success' => true] + $result);
    }

    // GET: Rekap satu siswa
    public function recapShow(ProgressReportRequest $request) {
        [$year, $month] = $request->period();

        return response()->json([
            'success' => true,
            'data'    => $this->recaps->detail($request->student_id, ClassRoom::findOrFail($request->class_id), $year, $month),
        ]);
    }

    // GET: Daftar rapor satu semester
    public function semester(ProgressReportRequest $request) {
        $result = $this->semesters->list((int) $request->academic_year, $request->term, $request->only(['education_level', 'class_id', 'keyword', 'status']));

        return response()->json(['success' => true] + $result);
    }

    // GET: Detail rapor semester (live bila draft, snapshot bila terbit)
    public function semesterShow(ProgressReportRequest $request) {
        $class = ClassRoom::findOrFail($request->class_id);
        $data = $this->semesters->detail($request->student_id, $class, (int) $request->academic_year, $request->term);

        return response()->json([
            'success' => true,
            'data'    => $data + ['template' => DevelopmentTemplate::for(Student::findOrFail($request->student_id), $class)],
        ]);
    }

    // PUT: Rekomendasi perkembangan dan catatan bimbel
    public function saveReport(ProgressReportRequest $request) {
        $this->semesters->save(
            $request->student_id,
            ClassRoom::findOrFail($request->class_id),
            (int) $request->academic_year,
            $request->term,
            $request->recommendation,
            $request->general_note
        );

        return response()->json(['success' => true, 'message' => 'Rapor disimpan.']);
    }

    // POST: Terbitkan rapor (satu, beberapa, atau seluruh siswa kelas)
    public function publish(ProgressReportRequest $request) {
        $result = $this->semesters->publish(
            ClassRoom::findOrFail($request->class_id), (int) $request->academic_year, $request->term, $request->student_ids
        );

        $message = "{$result['published']} rapor diterbitkan.";
        if ($result['skipped'] > 0) $message .= " {$result['skipped']} rapor sudah terbit sebelumnya.";
        if ($result['empty'] > 0) $message .= " {$result['empty']} dilewati karena belum ada data.";

        return response()->json(['success' => true, 'message' => $message, 'data' => $result]);
    }

    // POST: Tarik rapor ke draft
    public function unpublish(ProgressReport $report) {
        $this->reports->unpublish($report);

        return response()->json(['success' => true, 'message' => 'Rapor ditarik ke draft. Orang tua tidak lagi dapat melihatnya.']);
    }

    // GET: Arsip rapor bulanan yang pernah terbit
    public function archive(Request $request) {
        $rows = $this->reports->publishedFor(null, 'MONTH');
        if ($request->filled('education_level')) {
            $ids = ClassRoom::where('education_level', $request->education_level)->pluck('id')->all();
            $rows = $rows->filter(fn($r) => in_array($r['class']['id'], $ids, true));
        }
        if ($request->filled('class_id')) {
            $rows = $rows->where('class.id', $request->class_id);
        }
        if ($request->filled('keyword')) {
            $keyword = mb_strtolower((string) $request->keyword);
            $rows = $rows->filter(fn($r) => str_contains(mb_strtolower($r['student']['name']), $keyword));
        }

        return response()->json(['success' => true, 'data' => $rows->values()]);
    }

    public function archiveShow(string $report) {
        return response()->json(['success' => true, 'data' => $this->reports->findPublishedFor(null, $report, 'MONTH')]);
    }
}
