import 'dart:convert';

import 'package:bimbel_reng/screens/parent/parent_home.dart';
import 'package:bimbel_reng/screens/student/student_home.dart';
import 'package:bimbel_reng/screens/tentor/tentor_home.dart';
import 'package:bimbel_reng/utils/dashboard.dart';
import 'package:bimbel_reng/widgets/portal_shell.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';

// Beranda tiap portal menyajikan isi yang sama dengan dashboard web.

http.Client server(Map<String, Object> routes) => MockClient((request) async {
      final match = routes.entries.where((e) => request.url.path.endsWith(e.key));
      final body = match.isEmpty ? {'data': [], 'unread': 0} : match.first.value;
      return http.Response(jsonEncode(body), 200, headers: {'content-type': 'application/json'});
    });

Future<void> tampilkan(WidgetTester tester, Widget home, Map<String, Object> routes, Future<void> Function() periksa) async {
  // Layar tinggi agar seluruh isi daftar ikut dibangun
  tester.view.physicalSize = const Size(420, 3200);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  FlutterSecureStorage.setMockInitialValues({});
  await http.runWithClient(() async {
    await tester.pumpWidget(MaterialApp(home: home));
    await tester.pumpAndSettle();
    await periksa();
    await tester.pumpWidget(const SizedBox());
  }, () => server(routes));
}

const tentorDashboard = {
  'data': {
    'tentor_name': 'Budi',
    'summary': {'total': 0, 'completed': 0, 'upcoming': 0, 'in_progress': 0, 'week_total': 5},
    'next_session': null,
    'following_session': {'session_date': '2099-01-02', 'start_time': '15:00', 'subject_name': 'Matematika', 'class_name': 'Kelas 5A'},
    'today_schedules': [],
    'needs_attention': [
      {'type': 'Absensi', 'session_id': 's1', 'message': 'Absensi 3 Des: 1 siswa belum dicatat.'},
      {'type': 'Absensi', 'session_id': 's2', 'message': 'Absensi 4 Des: 2 siswa belum dicatat.'},
    ],
    'attention_summary': [
      {'key': 'attendance', 'label': 'Absensi belum lengkap', 'count': 2, 'link': '/tentor/attendances'},
      {'key': 'essays', 'label': 'Essay menunggu dinilai', 'count': 0, 'link': '/tentor/evaluations'},
    ],
    'recent_activities': [],
  }
};

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));

  test('keterangan tagihan sama dengan web', () {
    expect(dueNote({'open_invoices_count': 0}), isNull);
    final note = dueNote({'open_invoices_count': 4, 'overdue_count': 2, 'pending_proof_count': 1})!;
    expect(note.text, '2 dari 4 tagihan lewat jatuh tempo • 1 bukti sedang diperiksa');
    expect(note.action, 'Bayar');
    expect(dueNote({'open_invoices_count': 2, 'pending_proof_count': 2})!.action, 'Lihat status');
  });

  test('waktu les berikutnya', () {
    String at(String date) => sessionWhen({'session_date': date, 'start_time': '15:00'}, DateTime(2026, 12, 5));
    expect(at('2026-12-05'), 'Hari ini 15:00');
    expect(at('2026-12-06'), 'Besok 15:00');
    expect(at('2026-12-07'), 'Sen, 7 Des 15:00');
  });

  testWidgets('notifikasi tentor: penilaian, absensi, dan catatan rapor punya tujuan', (tester) async {
    await tampilkan(tester, const TentorHome(), {'/tentor/dashboard': tentorDashboard}, () async {
      final shell = tester.widget<PortalShell>(find.byType(PortalShell));
      final tujuan = {for (final t in shell.tabs) ...t.links, ...shell.pages.keys};
      expect(tujuan, containsAll(['/tentor/schedules', '/tentor/attendances', '/tentor/evaluations', '/tentor/progress', '/tentor/honor']));
    });
  });

  testWidgets('beranda tentor: sesi berikutnya dan pekerjaan diringkas', (tester) async {
    await tampilkan(tester, const TentorHome(), {'/tentor/dashboard': tentorDashboard}, () async {
      expect(find.text('Dashboard Tentor'), findsOneWidget);
      expect(find.textContaining('15:00'), findsWidgets);
      expect(find.text('Perlu tindakan (2)'), findsOneWidget);

      // Lebih dari satu sesi: tampilkan daftarnya untuk dipilih
      await tester.tap(find.text('Absensi belum lengkap'));
      await tester.pumpAndSettle();
      expect(find.textContaining('4 Des: 2 siswa'), findsOneWidget);
      Navigator.pop(tester.element(find.textContaining('4 Des: 2 siswa')));
      await tester.pumpAndSettle();
    });
  });

  testWidgets('penilaian tentor: daftar yang belum mengumpulkan', (tester) async {
    await tampilkan(tester, const TentorHome(), {
      '/tentor/dashboard': tentorDashboard,
      '/exam-results/not-submitted': {
        'data': [
          {
            'exam_id': 'e1', 'exam_title': 'Kuis Perkalian', 'subject_name': 'Matematika', 'closes_at': '2026-12-07T12:00',
            'students': [{'student_id': 'a', 'student_name': 'Ani', 'class_name': 'Kelas 5A', 'status': 'NOT_STARTED'}],
          }
        ]
      },
    }, () async {
      await tester.tap(find.text('Penilaian'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Belum'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Kuis Perkalian'), findsOneWidget);
      expect(find.text('Ani'), findsOneWidget);
      expect(find.text('Belum mulai'), findsOneWidget);
    });
  });

  testWidgets('beranda siswa: ujian yang dibuka tampil di atas dengan nilai berskala', (tester) async {
    await tampilkan(tester, const StudentHome(), {
      '/student/dashboard': {
        'data': {
          'student': {'name': 'Ani'}, 'classes': [], 'today_sessions': [], 'upcoming_sessions': [], 'recent_materials': [],
          'attendance': {'period': 'Desember 2026', 'percentage': 71.4, 'hadir': 5, 'recorded_sessions': 7, 'held_sessions': 8},
        }
      },
      '/student/exams': {
        'data': {
          'available': [{'exam_id': 'e1', 'title': 'Kuis Perkalian', 'subject_name': 'Matematika', 'duration': 30, 'total_questions': 5}],
          'upcoming': [],
          'history': [{'id': 'r1', 'exam_title': 'Ulangan Pecahan', 'subject_name': 'Matematika', 'status': 'GRADED', 'score': 44, 'total_score': 50}],
        }
      },
    }, () async {
      expect(find.text('Dashboard Siswa'), findsOneWidget);
      expect(find.text('Kuis Perkalian'), findsOneWidget);
      expect(find.text('Kerjakan'), findsOneWidget);
      expect(find.text('Ulangan Pecahan'), findsOneWidget);
      expect(find.text('44/50'), findsOneWidget);
      expect(find.text('88%'), findsOneWidget);
    });
  });

  testWidgets('beranda orang tua: tagihan, perhatian, dan ringkasan per anak', (tester) async {
    await tampilkan(tester, const ParentHome(), {
      '/parent/dashboard': {
        'data': {
          'parent': {'name': 'Ibu Rina'},
          'children': [{'id': 'a', 'name': 'Ani', 'classes': [{'name': 'Kelas 5A'}]}],
          'children_summary': [{'id': 'a', 'last_result': null, 'next_session': null}],
          'summary': {
            'children_count': 1, 'active_classes_count': 1, 'attendance_percentage': 71.4, 'attendance_period': 'Desember 2026',
            'open_invoices_count': 3, 'outstanding': 600000, 'overdue_count': 2, 'pending_requests': 0, 'pending_proof_count': 1,
          },
          'attendance': [], 'today_sessions': [], 'upcoming_sessions': [], 'open_invoices': [], 'recent_results': [], 'latest_reports': [],
        }
      },
    }, () async {
      expect(find.text('Dashboard Orang Tua'), findsOneWidget);
      expect(find.text('2 dari 3 tagihan lewat jatuh tempo • 1 bukti sedang diperiksa'), findsOneWidget);
      expect(find.text('Bayar'), findsOneWidget);
      expect(find.text('Perlu perhatian (3)'), findsOneWidget);
      expect(find.text('Ani'), findsOneWidget);
      expect(find.text('Belum ada ujian'), findsOneWidget);
    });
  });
}
