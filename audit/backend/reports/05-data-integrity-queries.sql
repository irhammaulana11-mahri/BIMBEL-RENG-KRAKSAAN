-- Audit backend DB-A03: integritas data (orphan, konsistensi logis, duplikat).
-- BACA-SAJA: satu pernyataan SELECT, tidak mengubah apa pun. Aman dijalankan di salinan data sungguhan (staging/hasil restore).
-- Kolom baris_bermasalah harus 0 di semua baris. Hasil memuat hitungan saja, tanpa isi data pribadi.
-- Cara: psql -d <db_salinan> -f 05-data-integrity-queries.sql   (jangan jalankan terhadap production tanpa persetujuan)
-- Catatan: tabel tanpa baris menghasilkan 0 sehingga lulus "kosong"; cek ukuran data (lihat laporan 05) sebelum menyimpulkan.

select * from (
select 'A orphan' as kelompok, 'academic.attendance_corrections.requested_by -> master.users' as pemeriksaan, (select count(*) from academic.attendance_corrections x where x.requested_by is not null and not exists (select 1 from master.users u where u.id = x.requested_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'academic.attendance_corrections.reviewed_by -> master.users' as pemeriksaan, (select count(*) from academic.attendance_corrections x where x.reviewed_by is not null and not exists (select 1 from master.users u where u.id = x.reviewed_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'academic.location_change_requests.reviewed_by -> master.users' as pemeriksaan, (select count(*) from academic.location_change_requests x where x.reviewed_by is not null and not exists (select 1 from master.users u where u.id = x.reviewed_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'academic.progress_reports.created_by -> master.users' as pemeriksaan, (select count(*) from academic.progress_reports x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'academic.progress_reports.published_by -> master.users' as pemeriksaan, (select count(*) from academic.progress_reports x where x.published_by is not null and not exists (select 1 from master.users u where u.id = x.published_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'academic.reschedule_requests.reviewed_by -> master.users' as pemeriksaan, (select count(*) from academic.reschedule_requests x where x.reviewed_by is not null and not exists (select 1 from master.users u where u.id = x.reviewed_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'academic.session_activities.created_by -> master.users' as pemeriksaan, (select count(*) from academic.session_activities x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'academic.session_activities.updated_by -> master.users' as pemeriksaan, (select count(*) from academic.session_activities x where x.updated_by is not null and not exists (select 1 from master.users u where u.id = x.updated_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'exam.exam_results.graded_by -> master.users' as pemeriksaan, (select count(*) from exam.exam_results x where x.graded_by is not null and not exists (select 1 from master.users u where u.id = x.graded_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'exam.exams.created_by -> master.users' as pemeriksaan, (select count(*) from exam.exams x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.credit_applications.created_by -> master.users' as pemeriksaan, (select count(*) from finance.credit_applications x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.credit_notes.created_by -> master.users' as pemeriksaan, (select count(*) from finance.credit_notes x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.fee_rules.created_by -> master.users' as pemeriksaan, (select count(*) from finance.fee_rules x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.invoices.created_by -> master.users' as pemeriksaan, (select count(*) from finance.invoices x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.operational_expenses.created_by -> master.users' as pemeriksaan, (select count(*) from finance.operational_expenses x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payment_reversals.approved_by -> master.users' as pemeriksaan, (select count(*) from finance.payment_reversals x where x.approved_by is not null and not exists (select 1 from master.users u where u.id = x.approved_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payment_reversals.rejected_by -> master.users' as pemeriksaan, (select count(*) from finance.payment_reversals x where x.rejected_by is not null and not exists (select 1 from master.users u where u.id = x.rejected_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payment_reversals.requested_by -> master.users' as pemeriksaan, (select count(*) from finance.payment_reversals x where x.requested_by is not null and not exists (select 1 from master.users u where u.id = x.requested_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payments.submitted_by -> master.users' as pemeriksaan, (select count(*) from finance.payments x where x.submitted_by is not null and not exists (select 1 from master.users u where u.id = x.submitted_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payroll_adjustments.settled_by -> master.users' as pemeriksaan, (select count(*) from finance.payroll_adjustments x where x.settled_by is not null and not exists (select 1 from master.users u where u.id = x.settled_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payroll_exceptions.reviewed_by -> master.users' as pemeriksaan, (select count(*) from finance.payroll_exceptions x where x.reviewed_by is not null and not exists (select 1 from master.users u where u.id = x.reviewed_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payroll_transfers.paid_by -> master.users' as pemeriksaan, (select count(*) from finance.payroll_transfers x where x.paid_by is not null and not exists (select 1 from master.users u where u.id = x.paid_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payrolls.approved_by -> master.users' as pemeriksaan, (select count(*) from finance.payrolls x where x.approved_by is not null and not exists (select 1 from master.users u where u.id = x.approved_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payrolls.created_by -> master.users' as pemeriksaan, (select count(*) from finance.payrolls x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payrolls.generated_by -> master.users' as pemeriksaan, (select count(*) from finance.payrolls x where x.generated_by is not null and not exists (select 1 from master.users u where u.id = x.generated_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.refunds.paid_by -> master.users' as pemeriksaan, (select count(*) from finance.refunds x where x.paid_by is not null and not exists (select 1 from master.users u where u.id = x.paid_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'logs.finance_audit_logs.actor_id -> master.users' as pemeriksaan, (select count(*) from logs.finance_audit_logs x where x.actor_id is not null and not exists (select 1 from master.users u where u.id = x.actor_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'master.student_registration_requests.reviewed_by -> master.users' as pemeriksaan, (select count(*) from master.student_registration_requests x where x.reviewed_by is not null and not exists (select 1 from master.users u where u.id = x.reviewed_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'public.backup_settings.updated_by -> master.users' as pemeriksaan, (select count(*) from public.backup_settings x where x.updated_by is not null and not exists (select 1 from master.users u where u.id = x.updated_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'public.backups.created_by -> master.users' as pemeriksaan, (select count(*) from public.backups x where x.created_by is not null and not exists (select 1 from master.users u where u.id = x.created_by))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'academic.attendance_corrections.student_attendance_id -> academic.student_attendances' as pemeriksaan, (select count(*) from academic.attendance_corrections x where x.student_attendance_id is not null and not exists (select 1 from academic.student_attendances y where y.id = x.student_attendance_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.credit_notes.correction_id -> academic.attendance_corrections' as pemeriksaan, (select count(*) from finance.credit_notes x where x.correction_id is not null and not exists (select 1 from academic.attendance_corrections y where y.id = x.correction_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.invoices.correction_id -> academic.attendance_corrections' as pemeriksaan, (select count(*) from finance.invoices x where x.correction_id is not null and not exists (select 1 from academic.attendance_corrections y where y.id = x.correction_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.payroll_adjustments.correction_id -> academic.attendance_corrections' as pemeriksaan, (select count(*) from finance.payroll_adjustments x where x.correction_id is not null and not exists (select 1 from academic.attendance_corrections y where y.id = x.correction_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'finance.refunds.correction_id -> academic.attendance_corrections' as pemeriksaan, (select count(*) from finance.refunds x where x.correction_id is not null and not exists (select 1 from academic.attendance_corrections y where y.id = x.correction_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'master.students.education_level_id -> master.education_levels' as pemeriksaan, (select count(*) from master.students x where x.education_level_id is not null and not exists (select 1 from master.education_levels y where y.id = x.education_level_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'session_activities.activityable (material)' as pemeriksaan, (select count(*) from academic.session_activities a where a.activityable_type='material' and not exists (select 1 from academic.materials m where m.id = a.activityable_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'session_activities.activityable (exam)' as pemeriksaan, (select count(*) from academic.session_activities a where a.activityable_type='exam' and not exists (select 1 from exam.exams m where m.id = a.activityable_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'notifications.notifiable_id -> users' as pemeriksaan, (select count(*) from public.notifications n where not exists (select 1 from master.users u where u.id = n.notifiable_id))::bigint as baris_bermasalah
union all
select 'A orphan' as kelompok, 'personal_access_tokens.tokenable_id -> users' as pemeriksaan, (select count(*) from public.personal_access_tokens t where not exists (select 1 from master.users u where u.id::text = t.tokenable_id::text))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'user siswa tanpa profil students' as pemeriksaan, (select count(*) from master.users u join master.roles r on r.id=u.role_id where r.role_name='siswa' and not exists (select 1 from master.students s where s.user_id=u.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'user tentor tanpa profil tentors' as pemeriksaan, (select count(*) from master.users u join master.roles r on r.id=u.role_id where r.role_name='tentor' and not exists (select 1 from master.tentors t where t.user_id=u.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'user orang_tua tanpa profil parents' as pemeriksaan, (select count(*) from master.users u join master.roles r on r.id=u.role_id where r.role_name='orang_tua' and not exists (select 1 from master.parents p where p.user_id=u.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'profil students milik user bukan siswa' as pemeriksaan, (select count(*) from master.students s join master.users u on u.id=s.user_id join master.roles r on r.id=u.role_id where r.role_name<>'siswa')::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'profil tentors milik user bukan tentor' as pemeriksaan, (select count(*) from master.tentors s join master.users u on u.id=s.user_id join master.roles r on r.id=u.role_id where r.role_name<>'tentor')::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'profil parents milik user bukan orang_tua' as pemeriksaan, (select count(*) from master.parents s join master.users u on u.id=s.user_id join master.roles r on r.id=u.role_id where r.role_name<>'orang_tua')::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'siswa tanpa orang tua' as pemeriksaan, (select count(*) from master.students s where not exists (select 1 from master.parent_students ps where ps.student_id=s.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'orang tua tanpa anak' as pemeriksaan, (select count(*) from master.parents p where not exists (select 1 from master.parent_students ps where ps.parent_id=p.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'siswa aktif tanpa kelas' as pemeriksaan, (select count(*) from master.students s where s.is_active and not exists (select 1 from academic.class_students cs where cs.student_id=s.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'kelas aktif tanpa siswa' as pemeriksaan, (select count(*) from academic.classes c where c.is_active and not exists (select 1 from academic.class_students cs where cs.class_id=c.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'jadwal tanpa sesi' as pemeriksaan, (select count(*) from academic.schedules s where not exists (select 1 from academic.schedule_sessions x where x.schedule_id=s.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'sesi COMPLETED tanpa absensi tentor' as pemeriksaan, (select count(*) from academic.schedule_sessions s where s.status='COMPLETED' and not exists (select 1 from academic.tentor_attendances a where a.session_id=s.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'sesi COMPLETED tanpa absensi siswa' as pemeriksaan, (select count(*) from academic.schedule_sessions s where s.status='COMPLETED' and not exists (select 1 from academic.student_attendances a where a.session_id=s.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'absensi siswa untuk siswa di luar kelas sesinya' as pemeriksaan, (select count(*) from academic.student_attendances a join academic.schedule_sessions s on s.id=a.session_id join academic.schedules sc on sc.id=s.schedule_id where not exists (select 1 from academic.class_students cs where cs.class_id=sc.class_id and cs.student_id=a.student_id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'tagihan: remaining <> total - paid' as pemeriksaan, (select count(*) from finance.invoices where round(remaining_amount,2)<>round(total_amount-paid_amount,2) and status<>'CANCELLED')::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'tagihan: total <> subtotal - discount' as pemeriksaan, (select count(*) from finance.invoices where round(total_amount,2)<>round(subtotal-discount,2))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'tagihan: subtotal <> jumlah item (tagihan periodik)' as pemeriksaan, (select count(*) from finance.invoices i where i.period_month is not null and i.status<>'CANCELLED' and round(i.subtotal,2)<>round(coalesce((select sum(x.subtotal) from finance.invoice_items x where x.invoice_id=i.id),0),2))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'tagihan: paid_amount <> alokasi pembayaran CONFIRMED' as pemeriksaan, (select count(*) from finance.invoices i where round(i.paid_amount,2)<>round(coalesce((select sum(d.amount_paid) from finance.payment_details d join finance.payments p on p.id=d.payment_id where d.invoice_id=i.id and p.status='CONFIRMED'),0),2))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'pembayaran: total <> jumlah rincian (non-REJECTED)' as pemeriksaan, (select count(*) from finance.payments p where p.status<>'REJECTED' and round(p.total_amount,2)<>round(coalesce((select sum(amount_paid) from finance.payment_details d where d.payment_id=p.id),0),2))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'pembayaran CONFIRMED tanpa rincian alokasi' as pemeriksaan, (select count(*) from finance.payments p where p.status='CONFIRMED' and not exists (select 1 from finance.payment_details d where d.payment_id=p.id))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'payroll: total <> jumlah rincian' as pemeriksaan, (select count(*) from finance.payrolls p where round(p.total_amount,2)<>round(coalesce((select sum(d.subtotal) from finance.payroll_details d where d.payroll_id=p.id),0),2))::bigint as baris_bermasalah
union all
select 'B logis' as kelompok, 'hasil ujian selesai tanpa waktu kumpul' as pemeriksaan, (select count(*) from exam.exam_results where status<>'IN_PROGRESS' and submitted_at is null)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'email user ganda (abaikan huruf)' as pemeriksaan, (select count(*) from (select lower(email) from master.users group by 1 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'NIS siswa ganda' as pemeriksaan, (select count(*) from (select nis from master.students where nis is not null group by 1 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'user_id ganda di students' as pemeriksaan, (select count(*) from (select user_id from master.students where user_id is not null group by 1 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'user_id ganda di tentors' as pemeriksaan, (select count(*) from (select user_id from master.tentors group by 1 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'user_id ganda di parents' as pemeriksaan, (select count(*) from (select user_id from master.parents group by 1 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'pasangan class_students ganda' as pemeriksaan, (select count(*) from (select class_id,student_id from academic.class_students group by 1,2 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'pasangan parent_students ganda' as pemeriksaan, (select count(*) from (select parent_id,student_id from master.parent_students group by 1,2 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'pasangan schedule_students ganda' as pemeriksaan, (select count(*) from (select schedule_id,student_id from academic.schedule_students group by 1,2 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'pasangan tentor_subjects ganda' as pemeriksaan, (select count(*) from (select tentor_id,subject_id from master.tentor_subjects group by 1,2 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'tagihan ganda per siswa+kelas+bulan' as pemeriksaan, (select count(*) from (select student_id,class_id,period_month,period_year from finance.invoices where period_month is not null and status<>'CANCELLED' group by 1,2,3,4 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'absensi siswa ganda per sesi+siswa' as pemeriksaan, (select count(*) from (select session_id,student_id from academic.student_attendances group by 1,2 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'absensi tentor ganda per sesi' as pemeriksaan, (select count(*) from (select session_id from academic.tentor_attendances group by 1 having count(*)>1) x)::bigint as baris_bermasalah
union all
select 'C duplikat' as kelompok, 'hasil ujian IN_PROGRESS ganda per siswa+ujian' as pemeriksaan, (select count(*) from (select exam_id,student_id from exam.exam_results where status='IN_PROGRESS' group by 1,2 having count(*)>1) x)::bigint as baris_bermasalah
) hasil
order by kelompok, pemeriksaan;
