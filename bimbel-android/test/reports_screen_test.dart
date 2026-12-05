import 'dart:convert';

import 'package:bimbel_reng/screens/reports_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';

// Rekap bulanan, rapor semester, dan arsip untuk orang tua & siswa; sama dengan versi web.

final diminta = <Uri>[];

final kartu = {
  'report_id': 'r1',
  'period': {'label': 'Semester Ganjil 2026/2027'},
  'student': {'id': 's', 'name': 'Ani'},
  'class': {'id': 'c', 'name': 'Kelas 5A'},
  'attendance_percentage': 62.5,
  'exam_average': 72,
  'published_at': '2026-12-05 09:00',
};

const barisRekap = {
  'student_id': 's', 'student_name': 'Ani', 'class_id': 'c', 'class_name': 'Kelas 5A',
  'attendance_percentage': 50, 'exam_average': 80, 'held_sessions': 4, 'has_data': true,
  'subjects_count': 2, 'notes_filled': 1,
};

const rekap = {
  'provisional': true,
  'attendance': {'held_sessions': 4, 'hadir': 2, 'izin': 0, 'sakit': 1, 'alpa': 0, 'percentage': 50},
  'exam': {'count': 1, 'average': 80},
  'pending_exams': 1,
  'exams': [{'title': 'Ulangan Pecahan', 'subject_name': 'Matematika', 'date': '2026-12-02 08:00:00', 'raw_score': 40, 'total_score': 50, 'score': 80}],
  'subjects': [
    {
      'subject_name': 'Matematika', 'tentor_name': 'Budi', 'held_sessions': 4, 'hadir': 2, 'exam_average': 80,
      'meetings': [{'date': '2026-12-02', 'attendance_status': null, 'activities': [{'type': 'MATERIAL', 'title': 'Pecahan senilai'}]}],
      'note': 'Sudah lancar.', 'note_by': 'Budi',
    },
  ],
};

const semester = {
  'attendance': {'held_sessions': 8, 'hadir': 5, 'izin': 0, 'sakit': 1, 'alpa': 1, 'percentage': 62.5},
  'exam': {'count': 4, 'average': 72},
  'published_at': '2026-12-05 09:00',
  'months': [{'label': 'Desember 2026', 'attendance_percentage': 62.5, 'exam_average': 74}],
  'subjects': [
    {
      'subject_name': 'Matematika', 'tentor_name': 'Budi', 'held_sessions': 4, 'hadir': 3, 'exam_average': 75,
      'notes': [{'period_label': 'Desember 2026', 'note': 'Sudah lancar.', 'note_by': 'Budi'}],
    },
  ],
  'exams': [],
  'general_note': 'Terima kasih.',
  'recommendation': {'summary': 'Ananda rajin.'},
  'recommendation_from_ai': false,
};

http.Client server({List arsip = const []}) => MockClient((request) async {
      diminta.add(request.url);
      final path = request.url.path;
      final Object data = path.endsWith('/recap/detail')
          ? rekap
          : path.endsWith('/recap')
              ? [barisRekap]
              : path.endsWith('/semester')
                  ? [kartu]
                  : path.endsWith('/archive')
                      ? arsip
                      : semester;
      return http.Response(jsonEncode({'data': data}), 200);
    });

String bulan(int geser) =>
    DateFormat('MMMM yyyy', 'id_ID').format(DateTime(DateTime.now().year, DateTime.now().month + geser));

Future<void> buka(WidgetTester tester, {String basePath = '/parent/progress-reports', String initialTab = 'recap'}) async {
  tester.view.physicalSize = const Size(1080, 6000);
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(home: ReportsScreen(basePath: basePath, initialTab: initialTab)));
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));
  setUp(diminta.clear);

  testWidgets('bawaannya rekap bulan berjalan bertanda Sementara, Arsip hilang bila kosong', (tester) async {
    await http.runWithClient(() async {
      await buka(tester);
      expect(find.text('Rekap Bulanan'), findsOneWidget);
      expect(find.text('Rapor Semester'), findsOneWidget);
      expect(find.text('Arsip'), findsNothing);
      expect(find.text(bulan(0)), findsOneWidget);
      expect(find.textContaining('Sementara'), findsOneWidget);
      expect(find.text('Ani • Kelas 5A'), findsOneWidget);

      await tester.tap(find.byTooltip('Bulan sebelumnya'));
      await tester.pumpAndSettle();
      expect(find.text(bulan(-1)), findsOneWidget);
      expect(find.textContaining('Sementara'), findsNothing);
    }, server);
  });

  testWidgets('detail rekap memuat materi, catatan, dan essay yang menunggu penilaian', (tester) async {
    await http.runWithClient(() async {
      await buka(tester);
      await tester.tap(find.text('Ani • Kelas 5A'));
      await tester.pumpAndSettle();

      expect(find.textContaining('1 essay menunggu penilaian'), findsOneWidget);
      expect(find.textContaining('Pecahan senilai'), findsOneWidget);
      expect(find.textContaining('Belum diisi'), findsOneWidget);
      expect(find.textContaining('Sudah lancar.'), findsOneWidget);
      expect(find.textContaining('Ulangan Pecahan'), findsOneWidget);
      expect(diminta.last.queryParameters['student_id'], 's');
      expect(diminta.last.queryParameters['class_id'], 'c');
    }, server);
  });

  testWidgets('siswa tidak mengirim student_id', (tester) async {
    await http.runWithClient(() async {
      await buka(tester, basePath: '/student/progress-reports');
      await tester.tap(find.text('Ani • Kelas 5A'));
      await tester.pumpAndSettle();
      expect(diminta.last.path, endsWith('/student/progress-reports/recap/detail'));
      expect(diminta.last.queryParameters.containsKey('student_id'), isFalse);
    }, server);
  });

  testWidgets('dari notifikasi langsung ke Rapor Semester beserta detailnya; Arsip muncul bila ada', (tester) async {
    await http.runWithClient(() async {
      await buka(tester, initialTab: 'semester');
      expect(find.text('Arsip'), findsOneWidget);
      await tester.tap(find.textContaining('Semester Ganjil 2026/2027'));
      await tester.pumpAndSettle();

      expect(diminta.last.path, endsWith('/parent/progress-reports/r1'));
      expect(find.text('Desember 2026'), findsOneWidget);
      expect(find.textContaining('Desember 2026: Sudah lancar.'), findsOneWidget);
      expect(find.text('Ananda rajin.'), findsOneWidget);
      expect(find.text('Disusun oleh bimbel. Bukan diagnosis psikologis.'), findsOneWidget);
      expect(find.text('Terima kasih.'), findsOneWidget);
    }, () => server(arsip: [kartu]));
  });
}
