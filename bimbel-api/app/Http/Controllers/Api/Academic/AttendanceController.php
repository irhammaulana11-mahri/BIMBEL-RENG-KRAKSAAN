<?php

namespace App\Http\Controllers\Api\Academic;

use App\Http\Controllers\Controller;
use App\Models\Academic\ScheduleSession;
use App\Services\Academic\AttendanceService;
use App\Http\Requests\Academic\BulkStudentAttendanceRequest;
use App\Http\Requests\Academic\GetAttendanceRequest;
use Illuminate\Http\Request;
use App\Http\Requests\Academic\TentorAttendanceRequest;

class AttendanceController extends Controller {
    protected AttendanceService $attendanceService;

    public function __construct(AttendanceService $attendanceService) {
        $this->attendanceService = $attendanceService;
    }

    public function getStudentForm(ScheduleSession $session) {
        $result = $this->attendanceService->getStudentAttendanceForm($session);
        return response()->json($result, 200);
    }

    public function saveStudentBulk(BulkStudentAttendanceRequest $request, ScheduleSession $session) {
        $result = $this->attendanceService->saveBulkStudentAttendance($session, $request->validated());
        return response()->json($result, $result['success'] ? 200 : $result['code']);
    }

    public function getSessions(GetAttendanceRequest $request) {
        $needs = array_map(fn($sessions) => $sessions->count(), $this->attendanceService->needingAction());

        return response()->json(['success' => true, 'data' => $this->attendanceService->listSessions($request->validated()), 'needs' => $needs], 200);
    }

    public function complete(Request $request, ScheduleSession $session) {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:150']], [
            'reason.required' => 'Alasan wajib diisi.',
            'reason.min'      => 'Alasan minimal 5 karakter.',
        ]);
        $result = $this->attendanceService->completeByAdmin($session, $data['reason']);

        return response()->json($result, $result['success'] ? 200 : $result['code']);
    }

    public function saveTentor(TentorAttendanceRequest $request, ScheduleSession $session) {
        $result = $this->attendanceService->saveTentorAttendance($session, $request->validated());
        return response()->json($result, $result['success'] ? 200 : $result['code']);
    }
}
