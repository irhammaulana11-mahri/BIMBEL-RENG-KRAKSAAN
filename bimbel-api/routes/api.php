<?php

use Illuminate\Support\Facades\Route;

// Auth & Core
use App\Http\Controllers\Api\Finance\FeeRuleController;
use App\Http\Controllers\Api\Auth\AuthController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Common\UploadController;
use App\Http\Controllers\Api\Common\MaterialFileController;

// Admin Master
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\Admin\BackupController;
use App\Http\Controllers\Api\Admin\ParentController;
use App\Http\Controllers\Api\Admin\StudentController;
use App\Http\Controllers\Api\Admin\TentorController;
use App\Http\Controllers\Api\Admin\SubjectController;
use App\Http\Controllers\Api\Admin\TentorSubjectController;
use App\Http\Controllers\Api\Admin\EducationLevelController;

// Academic
use App\Http\Controllers\Api\Academic\ClassController;
use App\Http\Controllers\Api\Academic\LearningLocationController;
use App\Http\Controllers\Api\Academic\ScheduleController;
use App\Http\Controllers\Api\Academic\ClassStudentController;
use App\Http\Controllers\Api\Academic\CurriculumController;
use App\Http\Controllers\Api\Academic\MaterialController;
use App\Http\Controllers\Api\Academic\AttendanceController;
use App\Http\Controllers\Api\Academic\AttendanceCorrectionController;
use App\Http\Controllers\Api\Academic\SessionActivityController;

// Exam
use App\Http\Controllers\Api\Exam\ExamController;
use App\Http\Controllers\Api\Exam\QuestionController;
use App\Http\Controllers\Api\Exam\ExamResultController;

// Finance
use App\Http\Controllers\Api\Finance\FinanceAuditLogController;
use App\Http\Controllers\Api\Finance\InvoiceController;
use App\Http\Controllers\Api\Finance\PaymentController;
use App\Http\Controllers\Api\Finance\PaymentReversalController;
use App\Http\Controllers\Api\Finance\PayrollController;
use App\Http\Controllers\Api\Finance\OperationalExpenseController;
use App\Http\Controllers\Api\ParentPortal\ParentBillingController;
use App\Http\Controllers\Api\TentorPortal\TentorHonorController;

// Website Public / CMS
use App\Http\Controllers\Api\Website\CompanyProfileController;
use App\Http\Controllers\Api\Website\BannerController;
use App\Http\Controllers\Api\Website\ActivityController;
use App\Http\Controllers\Api\Website\ActivityImageController;
use App\Http\Controllers\Api\Website\ArticleCategoryController;
use App\Http\Controllers\Api\Website\FaqController;
use App\Http\Controllers\Api\Website\LeadController;
use App\Http\Controllers\Api\Website\PackageController;
use App\Http\Controllers\Api\Website\TestimonialController;
use App\Http\Controllers\Api\Website\ArticleController;

// TentorPortal
use App\Http\Controllers\Api\TentorPortal\TentorDashboardController;
use App\Http\Controllers\Api\TentorPortal\TentorScheduleController;
use App\Http\Controllers\Api\TentorPortal\TentorAttendanceCorrectionController;
use App\Http\Controllers\Api\TentorPortal\TentorExamResultController;

// StudentPortal
use App\Http\Controllers\Api\StudentPortal\StudentExamController;
use App\Http\Controllers\Api\StudentPortal\StudentProgressReportController;
use App\Http\Controllers\Api\StudentPortal\StudentLearningController;
use App\Http\Controllers\Api\StudentPortal\StudentProfileController;
use App\Http\Controllers\Api\TentorPortal\TentorProgressNoteController;
use App\Http\Controllers\Api\TentorPortal\TentorProfileController;
use App\Http\Controllers\Api\ParentPortal\ParentProgressReportController;
use App\Http\Controllers\Api\Academic\ProgressReportController;
use App\Http\Controllers\Api\Academic\ParentRequestController;
use App\Http\Controllers\Api\ParentPortal\ParentPortalController;



/*
| Semua ID di path adalah UUID. Nilai lain tidak cocok dengan route mana pun (404), tidak diteruskan ke
| database yang akan menolaknya sebagai error 500 (BE-009).
*/
Route::patterns(array_fill_keys([
    'activity', 'activity_image', 'adjustment', 'article', 'article_category', 'backup', 'banner', 'class',
    'company_profile', 'correction', 'curriculum', 'education_level', 'exam', 'exception', 'expense', 'faq',
    'feeRule', 'id', 'invoice', 'lead', 'location', 'locationRequest', 'material', 'package', 'parent', 'payment',
    'payroll', 'question', 'registration', 'report', 'rescheduleRequest', 'result', 'reversal', 'schedule',
    'session', 'sessionActivity', 'student', 'subject', 'tentor', 'testimonial', 'transfer', 'user',
], '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'));

/*
|--------------------------------------------------------------------------
| 1. PUBLIC ROUTES (Tanpa Autentikasi)
|--------------------------------------------------------------------------
*/

// Authentication
Route::post('/login', [AuthController::class, 'login']);

// Website Public Content (CMS): hanya baca + kirim formulir pendaftaran (lead)
Route::prefix('website')->group(function () {
    Route::get('articles/slug/{slug}', [ArticleController::class, 'showBySlug']);
    Route::get('activities/{activity}', [ActivityController::class, 'showPublic']);

    Route::apiResource('company-profiles', CompanyProfileController::class)->only(['index', 'show']);
    Route::apiResource('banners', BannerController::class)->only(['index', 'show']);
    Route::apiResource('packages', PackageController::class)->only(['index', 'show']);
    Route::apiResource('testimonials', TestimonialController::class)->only(['index', 'show']);
    Route::apiResource('activities', ActivityController::class)->only(['index']);
    Route::apiResource('articles', ArticleController::class)->only(['index', 'show']);
    Route::apiResource('article-categories', ArticleCategoryController::class)->only(['index', 'show']);
    Route::apiResource('faqs', FaqController::class)->only(['index', 'show']);

    // Formulir pendaftaran calon siswa dari website (dibatasi agar tidak di-spam)
    Route::post('leads', [LeadController::class, 'store'])->middleware('throttle:10,1');
});

// Website CMS (kelola konten & data lead): khusus Admin
Route::prefix('website')
    ->middleware(['auth:sanctum', 'role:admin,super_admin'])
    ->group(function () {
        Route::apiResource('company-profiles', CompanyProfileController::class)->except(['index', 'show']);
        Route::apiResource('banners', BannerController::class)->except(['index', 'show']);
        Route::apiResource('packages', PackageController::class)->except(['index', 'show']);
        Route::apiResource('testimonials', TestimonialController::class)->except(['index', 'show']);
        Route::apiResource('activities', ActivityController::class)->except(['index', 'show']);
        Route::apiResource('activity-images', ActivityImageController::class)->only(['store', 'destroy']);
        Route::apiResource('articles', ArticleController::class)->except(['index', 'show']);
        Route::apiResource('article-categories', ArticleCategoryController::class)->except(['index', 'show']);
        Route::apiResource('faqs', FaqController::class)->except(['index', 'show']);

        Route::get('leads', [LeadController::class, 'index']);
        Route::get('leads/{lead}', [LeadController::class, 'show']);
        Route::match(['put', 'patch'], 'leads/{lead}', [LeadController::class, 'update']);
        Route::delete('leads/{lead}', [LeadController::class, 'destroy']);
        Route::post('leads/{lead}/convert', [LeadController::class, 'convert']);
    });


/*
|--------------------------------------------------------------------------
| 2. AUTHENTICATED COMMON ROUTES (Siswa, Tentor, Admin, Parent)
|--------------------------------------------------------------------------
*/

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/profile', [AuthController::class, 'profile']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Berkas materi (disk privat): dibuka sesuai hak akses peran
    Route::get('/materials/{material}/file', [MaterialFileController::class, 'show']);

    // Upload gambar website (publik): khusus Admin. Berkas materi lewat admin/materials/upload (privat)
    Route::prefix('uploads')->middleware('role:admin,super_admin')->group(function () {
        Route::post('/image', [UploadController::class, 'image']);
    });
});


/*
|--------------------------------------------------------------------------
| 3. ADMIN & SUPER ADMIN MANAGEMENT ROUTES
|--------------------------------------------------------------------------
*/

Route::prefix('admin')
    ->middleware(['auth:sanctum', 'role:admin,super_admin'])
    ->group(function () {

        // --- MASTER DATA USERS, PARENTS, STUDENTS ---
        Route::get('dashboard', [DashboardController::class, 'index']);
        Route::put('password', [AuthController::class, 'updatePassword']);
        Route::get('users/options', [UserController::class, 'options']);
        Route::patch('users/{user}/toggle', [UserController::class, 'toggleStatus']);
        Route::patch('users/{user}/reset-password', [UserController::class, 'resetPassword']);
        Route::apiResource('users', UserController::class);

        // --- BACKUP & PEMULIHAN (khusus super admin) ---
        Route::prefix('backups')->middleware('role:super_admin')->controller(BackupController::class)->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::get('status', 'status');
            Route::put('settings', 'updateSettings');
            Route::post('upload', 'upload');
            Route::get('{backup}/verify', 'verify');
            Route::get('{backup}/download', 'download');
            Route::post('{backup}/restore', 'restore');
            Route::delete('{backup}', 'destroy');
        });
        // Akun orang tua dibuat lewat menu Users / persetujuan pendaftaran, bukan POST di sini (BE-011)
        Route::apiResource('parents', ParentController::class)->except(['store']);

        Route::patch('students/{student}/toggle', [StudentController::class, 'toggleStatus']);
        Route::get('students/{student}/overview', [StudentController::class, 'overview']);
        Route::post('students/{student}/account', [StudentController::class, 'createAccount']);
        Route::get('students/statistics', [StudentController::class, 'statistics']);
        Route::apiResource('students', StudentController::class);

        // --- MASTER JENJANG EDUCATION LEVEL ---
        Route::patch('education-levels/{education_level}/toggle', [EducationLevelController::class, 'toggleStatus']);
        Route::apiResource('education-levels', EducationLevelController::class)->except(['destroy', 'show']);

        // --- MASTER TENTOR ---
        Route::get('tentors/summary', [TentorController::class, 'summary']);
        Route::patch('tentors/{tentor}/toggle', [TentorController::class, 'toggleStatus']);
        Route::get('tentors/{tentor}/overview', [TentorController::class, 'overview']);
        Route::post('tentors/{tentor}/assign', [TentorController::class, 'assign']);
        Route::apiResource('tentors', TentorController::class);

        // Sub-resource Tentor -> Subject
        Route::prefix('tentors/{tentor}/subjects')->group(function () {
            Route::get('/', [TentorSubjectController::class, 'index']);
            Route::put('/', [TentorSubjectController::class, 'assign']);
            Route::delete('/{subject}', [TentorSubjectController::class, 'remove']);
        });

        // --- MASTER MATA PELAJARAN (SUBJECT) ---
        Route::get('subjects/statistics', [SubjectController::class, 'statistics']);
        Route::get('subjects/{subject}/schedules', [SubjectController::class, 'schedules']);
        Route::patch('subjects/{subject}/toggle', [SubjectController::class, 'toggleStatus']);
        Route::get('subjects/{subject}/overview', [SubjectController::class, 'overview']);
        Route::apiResource('subjects', SubjectController::class);

        // --- AKADEMIK: KURIKULUM & MATERI ---
        Route::patch('curriculums/{curriculum}/toggle', [CurriculumController::class, 'toggleStatus']);
        Route::apiResource('curriculums', CurriculumController::class);

        Route::post('materials/upload', [MaterialFileController::class, 'upload']);
        Route::patch('materials/{material}/toggle', [MaterialController::class, 'toggleStatus']);
        Route::apiResource('materials', MaterialController::class);

        // --- AKADEMIK: KELAS & ROMBEL ---
        Route::prefix('classes')->group(function () {    
            Route::get('summary', [ClassController::class, 'summary']);
            Route::get('available-subjects', [ClassController::class, 'getSubjectsForClass']);
            Route::get('available-tentors', [ClassController::class, 'getTentorsForClass']);
            Route::get('available-students', [ClassController::class, 'getStudentsForClass']);
            Route::get('unscheduled', [ClassController::class, 'unscheduled']);

            // Actions Preview DrawerDashboardTentor
            Route::put('{class}/subjects', [ClassController::class, 'updateSubjects']);
            Route::put('{class}/tentors', [ClassController::class, 'updateTentors']);
            Route::patch('{class}/toggle-status', [ClassController::class, 'toggleStatus']);
            Route::get('{class}/overview', [ClassController::class, 'overview']);
            Route::patch('{class}/progress-status', [ClassController::class, 'updateProgressStatus']);
            Route::post('{class}/duplicate', [ClassController::class, 'duplicate']);

            // Sub-resource Class -> Students
            Route::prefix('{class}/students')->group(function () {
                Route::get('/', [ClassStudentController::class, 'index']);
                Route::put('/', [ClassStudentController::class, 'assign']);
                Route::delete('/{student}', [ClassStudentController::class, 'remove']);
                });
        });
        Route::apiResource('classes', ClassController::class);

        // --- AKADEMIK: LOKASI, JADWAL & EXAM ---
        Route::get('locations/summary', [LearningLocationController::class, 'summary']);
        Route::get('locations/{location}/overview', [LearningLocationController::class, 'overview']);
        Route::patch('locations/{location}/toggle', [LearningLocationController::class, 'toggleStatus']);
        Route::apiResource('locations', LearningLocationController::class);
        
        Route::prefix('schedules')->group(function () {
            Route::get('/sessions', [ScheduleController::class, 'sessions']);
            Route::get('/summary', [ScheduleController::class, 'summary']);
            Route::post('/wizard', [ScheduleController::class, 'storeWizard']);
            Route::put('/sessions/{session}/reschedule', [ScheduleController::class, 'rescheduleSession']);
            Route::post('/wizard/validate', [ScheduleController::class, 'validateWizard']);
            Route::post('/sessions/validate-reschedule', [ScheduleController::class, 'validateReschedule']);
            Route::put('/sessions/{session}/cancel', [ScheduleController::class, 'cancelSession']);
            Route::get('/sessions/{session}/overview', [ScheduleController::class, 'sessionOverview']);
            Route::get('/{schedule}/overview', [ScheduleController::class, 'patternOverview']);
            Route::put('/sessions/{session}/details', [ScheduleController::class, 'updateSessionDetails']);
            Route::put('/{schedule}/pattern', [ScheduleController::class, 'updatePattern']);
            Route::put('/{schedule}/toggle-status', [ScheduleController::class, 'toggleStatus']);
            Route::post('/{schedule}/sessions', [ScheduleController::class, 'addSessions']);
        });
        // Jadwal dibuat lewat wizard (dicek bentrok) dan diubah lewat /{schedule}/pattern (BE-011)
        Route::apiResource('schedules', ScheduleController::class)->except(['store', 'update']);

        Route::prefix('session-activities')->group(function () {
            Route::get('/',[SessionActivityController::class, 'index']);
            Route::post('/',[SessionActivityController::class, 'store']);
            Route::get('/{sessionActivity}',[SessionActivityController::class, 'show']);
            Route::put('/{sessionActivity}',[SessionActivityController::class, 'update']);
            Route::patch('/{sessionActivity}/start',[SessionActivityController::class, 'start']);
            Route::patch('/{sessionActivity}/complete',[SessionActivityController::class, 'complete']);
            Route::patch('/{sessionActivity}/cancel',[SessionActivityController::class, 'cancel']);
            Route::delete('/{sessionActivity}',[SessionActivityController::class, 'destroy']);
        });

        Route::prefix('exams/{exam}')->group(function () {
            Route::patch('/status', [ExamController::class, 'changeStatus']);
            Route::get('/questions', [QuestionController::class, 'index']);
            Route::post('/questions', [QuestionController::class, 'store']);
            Route::get('/question-sources', [QuestionController::class, 'sources']);
            Route::post('/questions/import', [QuestionController::class, 'import']);
            Route::put('/questions/reorder', [QuestionController::class, 'reorder']);
            Route::put('/questions/{question}', [QuestionController::class, 'update']);
            Route::delete('/questions/{question}', [QuestionController::class, 'destroy']);
            Route::get('/results', [ExamResultController::class, 'index']);
        });
        Route::apiResource('exams', ExamController::class);
        Route::get('exam-results/{result}', [ExamResultController::class, 'show']);
        Route::put('exam-results/{result}/grade', [ExamResultController::class, 'grade']);
        Route::post('exam-results/{result}/reset', [ExamResultController::class, 'reset']);

        // --- PENGAJUAN ORANG TUA / TENTOR ---
        Route::get('/requests/summary', [ParentRequestController::class, 'summary']);
        Route::get('/reschedule-requests', [ParentRequestController::class, 'index'])->defaults('type', 'reschedule');
        Route::patch('/reschedule-requests/{rescheduleRequest}/approve', [ParentRequestController::class, 'approveReschedule']);
        Route::patch('/reschedule-requests/{rescheduleRequest}/reject', [ParentRequestController::class, 'rejectReschedule']);
        Route::get('/student-registrations', [ParentRequestController::class, 'index'])->defaults('type', 'registration');
        Route::patch('/student-registrations/{registration}/approve', [ParentRequestController::class, 'approveRegistration']);
        Route::patch('/student-registrations/{registration}/reject', [ParentRequestController::class, 'rejectRegistration']);
        Route::get('/location-requests', [ParentRequestController::class, 'index'])->defaults('type', 'location');
        Route::patch('/location-requests/{locationRequest}/approve', [ParentRequestController::class, 'approveLocation']);
        Route::patch('/location-requests/{locationRequest}/reject', [ParentRequestController::class, 'rejectLocation']);
        Route::patch('/location-requests/{locationRequest}/revoke', [ParentRequestController::class, 'revokeLocation']);

        // --- RAPOR PERKEMBANGAN SISWA ---
        Route::prefix('progress-reports')->group(function () {
            Route::get('/recap', [ProgressReportController::class, 'recap']);
            Route::get('/recap/detail', [ProgressReportController::class, 'recapShow']);
            Route::get('/semester', [ProgressReportController::class, 'semester']);
            Route::get('/semester/detail', [ProgressReportController::class, 'semesterShow']);
            Route::put('/semester/report', [ProgressReportController::class, 'saveReport']);
            Route::post('/semester/publish', [ProgressReportController::class, 'publish']);
            Route::get('/archive', [ProgressReportController::class, 'archive']);
            Route::get('/archive/{report}', [ProgressReportController::class, 'archiveShow']);
            Route::post('/{report}/unpublish', [ProgressReportController::class, 'unpublish']);
        });

        // --- KEUANGAN: TAGIHAN, PEMBAYARAN, HONOR, PENGELUARAN ---
        Route::prefix('finance')->group(function () {
            Route::get('/overview', [InvoiceController::class, 'overview']);
            Route::get('/invoices', [InvoiceController::class, 'index']);
            Route::post('/invoices', [InvoiceController::class, 'store']);
            Route::post('/invoices/preview', [InvoiceController::class, 'preview']);
            Route::post('/invoices/generate', [InvoiceController::class, 'generate']);
            Route::get('/invoices/{invoice}', [InvoiceController::class, 'show']);
            Route::get('/invoices/{invoice}/pdf', [InvoiceController::class, 'pdf']);
            Route::patch('/invoices/{invoice}/cancel', [InvoiceController::class, 'cancel']);

            Route::get('/audit-logs', [FinanceAuditLogController::class, 'index']);
            Route::get('/reports/self-approvals', [FinanceAuditLogController::class, 'selfApprovalReport']);

            Route::get('/payments', [PaymentController::class, 'index']);
            Route::post('/payments', [PaymentController::class, 'store']);
            Route::get('/payments/{payment}', [PaymentController::class, 'show']);
            Route::get('/payments/{payment}/proof', [PaymentController::class, 'proof']);
            Route::patch('/payments/{payment}/approve', [PaymentController::class, 'approve']);
            Route::patch('/payments/{payment}/reject', [PaymentController::class, 'reject']);
            Route::post('/payments/{payment}/reversals', [PaymentReversalController::class, 'store']);
            Route::get('/payment-reversals', [PaymentReversalController::class, 'index']);
            Route::patch('/payment-reversals/{reversal}/approve', [PaymentReversalController::class, 'approve']);
            Route::patch('/payment-reversals/{reversal}/reject', [PaymentReversalController::class, 'reject']);

            Route::get('/payrolls', [PayrollController::class, 'index']);
            Route::get('/payrolls/preview', [PayrollController::class, 'preview']);
            Route::post('/payrolls/generate', [PayrollController::class, 'generate']);
            Route::get('/payrolls/{payroll}', [PayrollController::class, 'show']);
            Route::patch('/payrolls/{payroll}/approve', [PayrollController::class, 'approve']);
            Route::post('/payrolls/{payroll}/transfers', [PayrollController::class, 'transfer']);
            Route::get('/payrolls/{payroll}/transfers/{transfer}/proof', [PayrollController::class, 'transferProof']);
            Route::get('/payroll-exceptions', [PayrollController::class, 'exceptions']);
            Route::patch('/payroll-exceptions/{exception}/approve', [PayrollController::class, 'approveException']);
            Route::patch('/payroll-exceptions/{exception}/reject', [PayrollController::class, 'rejectException']);
            Route::get('/payroll-adjustments', [PayrollController::class, 'adjustments']);
            Route::patch('/payroll-adjustments/{adjustment}/settle', [PayrollController::class, 'settleAdjustment']);
            Route::patch('/payroll-adjustments/{adjustment}/convert', [PayrollController::class, 'convertAdjustment']);
            Route::delete('/payrolls/{payroll}', [PayrollController::class, 'destroy']);
            Route::get('/tentor-rates', [PayrollController::class, 'rates']);
            Route::get('/fee-rules', [FeeRuleController::class, 'index']);
            Route::post('/fee-rules', [FeeRuleController::class, 'store']);
            Route::put('/fee-rules/{feeRule}', [FeeRuleController::class, 'update']);
            Route::delete('/fee-rules/{feeRule}', [FeeRuleController::class, 'destroy']);
            Route::patch('/tentor-rates/{tentor}', [PayrollController::class, 'updateRate']);

            Route::get('/cashflow', [OperationalExpenseController::class, 'cashflow']);
            Route::get('/expenses', [OperationalExpenseController::class, 'index']);
            Route::post('/expenses', [OperationalExpenseController::class, 'store']);
            Route::put('/expenses/{expense}', [OperationalExpenseController::class, 'update']);
            Route::delete('/expenses/{expense}', [OperationalExpenseController::class, 'destroy']);
        });

        Route::prefix('attendances')->group(function () {
            Route::get('/sessions/{session}/students', [AttendanceController::class, 'getStudentForm']);
            Route::post('/sessions/{session}/students', [AttendanceController::class, 'saveStudentBulk']);
            Route::put('/sessions/{session}/tentor', [AttendanceController::class, 'saveTentor']);
            Route::get('/sessions', [AttendanceController::class, 'getSessions']);
            // Admin menutup sesi yang tidak diakhiri tentor
            Route::post('/sessions/{session}/complete', [AttendanceController::class, 'complete']);
            // Koreksi absensi yang terkunci tagihan/payroll (D-01)
            Route::get('/corrections', [AttendanceCorrectionController::class, 'index']);
            Route::post('/sessions/{session}/corrections', [AttendanceCorrectionController::class, 'store']);
            Route::post('/corrections/{correction}/approve', [AttendanceCorrectionController::class, 'approve']);
            Route::patch('/corrections/{correction}/reject', [AttendanceCorrectionController::class, 'reject']);
        });

    });


/*
|--------------------------------------------------------------------------
| 4. PARENT PORTAL ROUTES
|--------------------------------------------------------------------------
*/

// Notifikasi dalam aplikasi (semua role)
Route::middleware('auth:sanctum')->prefix('notifications')->group(function () {
    Route::get('/', [\App\Http\Controllers\Api\NotificationController::class, 'index']);
    Route::patch('/read-all', [\App\Http\Controllers\Api\NotificationController::class, 'markAllRead']);
    Route::patch('/{id}/read', [\App\Http\Controllers\Api\NotificationController::class, 'markRead']);
});

Route::prefix('parent')
    ->middleware(['auth:sanctum', 'role:orang_tua'])
    ->group(function () {
        // Tagihan & pembayaran anak
        Route::get('/invoices', [ParentBillingController::class, 'invoices']);
        Route::get('/invoices/{id}', [ParentBillingController::class, 'showInvoice']);
        Route::get('/invoices/{id}/pdf', [ParentBillingController::class, 'invoicePdf']);
        Route::post('/invoices/{id}/payments', [ParentBillingController::class, 'submitPayment']);
        Route::get('/payments', [ParentBillingController::class, 'payments']);
        Route::get('/payments/{id}/proof', [ParentBillingController::class, 'proof']);

        // Dashboard, jadwal & pindah jadwal, hasil ujian
        Route::get('/dashboard', [ParentPortalController::class, 'dashboard']);
        Route::get('/schedules', [ParentPortalController::class, 'schedules']);
        Route::get('/sessions/{session}', [ParentPortalController::class, 'showSession']);
        Route::post('/sessions/{session}/reschedule-requests', [ParentPortalController::class, 'requestReschedule']);
        Route::get('/reschedule-requests', [ParentPortalController::class, 'rescheduleRequests']);
        Route::patch('/reschedule-requests/{id}/cancel', [ParentPortalController::class, 'cancelReschedule']);
        Route::post('/sessions/{session}/location-requests', [ParentPortalController::class, 'requestLocationChange']);
        Route::get('/location-requests', [ParentPortalController::class, 'locationChangeRequests']);
        Route::patch('/location-requests/{id}/cancel', [ParentPortalController::class, 'cancelLocationChange']);
        Route::get('/exam-results', [ParentPortalController::class, 'examResults']);

        // Profil & pendaftaran anak
        Route::get('/profile', [ParentPortalController::class, 'profile']);
        Route::put('/profile', [ParentPortalController::class, 'updateProfile']);
        Route::put('/password', [ParentPortalController::class, 'updatePassword']);
        Route::get('/registration-options', [ParentPortalController::class, 'registrationOptions']);
        Route::get('/student-registrations', [ParentPortalController::class, 'registrations']);
        Route::post('/student-registrations', [ParentPortalController::class, 'storeRegistration']);
        Route::patch('/student-registrations/{id}/cancel', [ParentPortalController::class, 'cancelRegistration']);

        // Rapor anak (yang sudah diterbitkan)
        Route::get('/progress-reports/recap', [ParentProgressReportController::class, 'recap']);
        Route::get('/progress-reports/recap/detail', [ParentProgressReportController::class, 'recapShow']);
        Route::get('/progress-reports/recap/trend', [ParentProgressReportController::class, 'recapTrend']);
        Route::get('/progress-reports/semester', [ParentProgressReportController::class, 'semesterReports']);
        Route::get('/progress-reports/archive', [ParentProgressReportController::class, 'archiveReports']);
        Route::get('/progress-reports/{id}', [ParentProgressReportController::class, 'showReport']);

        // Route::get('/profile', [ParentProfileController::class, 'show']);
        // Route::get('/students', [ParentStudentController::class, 'index']);
    });


/*
|--------------------------------------------------------------------------
| 5. TENTOR PORTAL ROUTES
|--------------------------------------------------------------------------
*/

Route::prefix('tentor')
    ->middleware(['auth:sanctum', 'role:tentor'])
    ->group(function () {
        Route::get('/dashboard', [TentorDashboardController::class, 'index']);
        Route::get('/schedules', [TentorScheduleController::class, 'index']);
        Route::get('/attendances', [TentorScheduleController::class, 'attendances']);
        Route::post('/sessions/{id}/start', [TentorScheduleController::class, 'startSession']);
        Route::post('/sessions/{id}/end', [TentorScheduleController::class, 'endSession']);
        Route::post('/sessions/{id}/attendance', [TentorScheduleController::class, 'saveAttendance']);
        Route::get('/attendance-corrections', [TentorAttendanceCorrectionController::class, 'index']);
        Route::post('/sessions/{id}/attendance-corrections', [TentorAttendanceCorrectionController::class, 'store']);
        Route::post('/sessions/{id}/reschedule-request', [TentorScheduleController::class, 'requestReschedule']);
        Route::get('/reschedule-requests', [TentorScheduleController::class, 'rescheduleRequests']);
        Route::patch('/reschedule-requests/{id}/cancel', [TentorScheduleController::class, 'cancelReschedule']);
        Route::post('/sessions/{id}/location-request', [TentorScheduleController::class, 'requestLocationChange']);
        Route::get('/location-requests', [TentorScheduleController::class, 'locationChangeRequests']);
        Route::patch('/location-requests/{id}/cancel', [TentorScheduleController::class, 'cancelLocationChange']);
        Route::get('/sessions/{id}/workspace', [TentorScheduleController::class, 'showWorkspace']);
        Route::get('/sessions/{id}/reference-data', [TentorScheduleController::class, 'getReferenceData']);
        Route::post('/sessions/{id}/activities', [TentorScheduleController::class, 'storeActivity']);
        Route::put('/sessions/{id}/activities/reorder', [TentorScheduleController::class, 'reorderActivities']);
        Route::patch('/sessions/{id}/activities/{activity}/start', [TentorScheduleController::class, 'startActivity']);
        Route::patch('/sessions/{id}/activities/{activity}/complete', [TentorScheduleController::class, 'completeActivity']);
        Route::patch('/sessions/{id}/activities/{activity}/cancel', [TentorScheduleController::class, 'cancelActivity']);
        Route::delete('/sessions/{id}/activities/{activity}', [TentorScheduleController::class, 'deleteActivity']);

        // Riwayat honor
        Route::get('/honor', [TentorHonorController::class, 'index']);
        Route::get('/honor/{payroll}/slip', [TentorHonorController::class, 'slip']);
        Route::post('/honor/{payroll}/receipt', [TentorHonorController::class, 'receipt']);
        Route::get('/honor/{payroll}/transfer-proof', [TentorHonorController::class, 'transferProof']);

        // Hasil ujian & penilaian essay
        Route::get('/exam-results', [TentorExamResultController::class, 'index']);
        Route::get('/exam-results/export', [TentorExamResultController::class, 'export']);
        Route::get('/exam-results/not-submitted', [TentorExamResultController::class, 'notSubmitted']);
        Route::get('/exam-results/{id}', [TentorExamResultController::class, 'show']);
        Route::put('/exam-results/{id}/grade', [TentorExamResultController::class, 'grade']);

        // Profil, password, dan murid
        Route::get('/profile', [TentorProfileController::class, 'show']);
        Route::put('/profile', [TentorProfileController::class, 'update']);
        Route::put('/password', [TentorProfileController::class, 'updatePassword']);
        Route::get('/students', [TentorProfileController::class, 'students']);

        // Catatan perkembangan siswa untuk rapor
        Route::get('/progress-notes', [TentorProgressNoteController::class, 'notes']);
        Route::put('/progress-notes', [TentorProgressNoteController::class, 'saveNotes']);
    });


/*
|--------------------------------------------------------------------------
| 6. STUDENT PORTAL ROUTES
|--------------------------------------------------------------------------
*/

Route::prefix('student')
    ->middleware(['auth:sanctum', 'role:siswa'])
    ->group(function () {
        // Ujian online
        Route::get('/exams', [StudentExamController::class, 'index']);
        Route::post('/exams/{exam}/start', [StudentExamController::class, 'start']);
        Route::get('/exam-results/{id}', [StudentExamController::class, 'show']);
        Route::put('/exam-results/{id}/answers', [StudentExamController::class, 'saveAnswer']);
        Route::post('/exam-results/{id}/submit', [StudentExamController::class, 'submit']);

        // Pembelajaran: dashboard, jadwal & aktivitas sesi, materi
        Route::get('/dashboard', [StudentLearningController::class, 'dashboard']);
        Route::get('/sessions', [StudentLearningController::class, 'sessions']);
        Route::get('/sessions/{id}', [StudentLearningController::class, 'showSession']);
        Route::get('/materials', [StudentLearningController::class, 'materials']);

        // Profil & ganti password
        Route::get('/profile', [StudentProfileController::class, 'show']);
        Route::put('/password', [StudentProfileController::class, 'updatePassword']);

        // Rapor (yang sudah diterbitkan)
        Route::get('/progress-reports/recap', [StudentProgressReportController::class, 'recap']);
        Route::get('/progress-reports/recap/detail', [StudentProgressReportController::class, 'recapShow']);
        Route::get('/progress-reports/recap/trend', [StudentProgressReportController::class, 'recapTrend']);
        Route::get('/progress-reports/semester', [StudentProgressReportController::class, 'semesterReports']);
        Route::get('/progress-reports/archive', [StudentProgressReportController::class, 'archiveReports']);
        Route::get('/progress-reports/{id}', [StudentProgressReportController::class, 'showReport']);
    });
