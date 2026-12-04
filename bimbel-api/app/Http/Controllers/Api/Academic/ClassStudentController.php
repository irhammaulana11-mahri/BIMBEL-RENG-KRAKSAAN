<?php

namespace App\Http\Controllers\Api\Academic;

use App\Http\Controllers\Controller;
use App\Models\Academic\ClassStudent;
use App\Models\Academic\ClassRoom;
use App\Http\Requests\Academic\ClassStudentRequest;
use App\Http\Resources\Academic\ClassResource;
use App\Http\Resources\Academic\ClassStudentResource;
use App\Services\Academic\ClassRules;
use Illuminate\Http\Request;


class ClassStudentController extends Controller {
    public function index(ClassRoom $class) {
        // Resource membaca relasi ->student, jadi kirim baris ClassStudent (bukan Student)
        return ClassStudentResource::collection(
            $class
                ->classStudents()
                ->with('student.user')
                ->get()
        );
    }

    public function show($id) {
        return response()->json(ClassStudent::with(['classRoom','student.user'])->findOrFail($id));
    }


    public function store(Request $request) {
        $request->validate(['class_id' => 'required','student_id' => 'required']);
        $data = ClassStudent::create([
            'class_id' => $request->class_id,
            'student_id' => $request->student_id
        ]);
        return response()->json(['success' => true,'data' => $data], 201);
    }


    public function update(Request $request, $id) {
        $data = ClassStudent::findOrFail($id);
        // Hanya kolom yang divalidasi yang boleh diubah (bukan seluruh input request)
        $data->update($request->validate([
            'class_id' => ['sometimes', 'uuid', 'exists:academic.classes,id'],
            'student_id' => ['sometimes', 'uuid', 'exists:master.students,id'],
        ]));
        return response()->json(['success' => true,'data' => $data]);
    }


    public function destroy($id) {
        ClassStudent::findOrFail($id)->delete();
        return response()->json(['success' => true]);
    }


    public function assign(ClassStudentRequest $request,ClassRoom $class) {
        $studentIds = $request->validated()['student_ids'];

        $error = ClassRules::studentCountError($class->class_type, $class->max_students, count($studentIds));
        if ($error) {
            return response()->json(['message' => $error], 422);
        }

        // | Synchronize
        $class->students()->sync($studentIds);

        // Data lengkap: web mengganti isi panel detail dengan respons ini
        return new ClassResource(
            $class
                ->fresh()
                ->load(['location', 'package', 'classSubjects.subject', 'classSubjects.tentor.user', 'students.user'])
                ->loadCount(['students', 'schedules'])
        );
    }


    public function remove(ClassRoom $class,string $student){
        $class->students()->detach($student);
        return response()->json([
            'success'=>true,
            'message'=>
            'Siswa berhasil dikeluarkan dari kelas.'
        ]);
    }
}