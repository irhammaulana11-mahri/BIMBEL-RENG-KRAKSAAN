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

List<Map<String, Object?>> tren(String akhir) {
  final end = DateTime.parse('$akhir-01');
  return [
    for (var i = 5; i >= 0; i--)
      {
        'period': DateFormat('yyyy-MM').format(DateTime(end.year, end.month - i)),
        'label': DateFormat('MMMM yyyy', 'id_ID').format(DateTime(end.year, end.month - i)),
        'attendance_percentage': i == 0 ? 50 : null,
        'exam_average': i < 2 ? 80 - i * 10 : null,
      },
  ];
}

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

http.Client server({List arsip = const [], List baris = const [barisRekap]}) => MockClient((request) async {
      diminta.add(request.url);
      final path = request.url.path;
      final Object data = path.endsWith('/recap/detail')
          ? rekap
          : path.endsWith('/recap/trend')
              ? tren(request.url.queryParameters['period']!)
              : path.endsWith('/recap')
              ? baris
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
      // Satu anak satu kelas: tidak perlu pilihan
      expect(find.widgetWithText(ChoiceChip, 'Ani'), findsNothing);

      await tester.tap(find.byTooltip('Bulan sebelumnya'));
      await tester.pumpAndSettle();
      expect(find.text(bulan(-1)), findsOneWidget);
      expect(find.textContaining('Sementara'), findsNothing);
    }, server);
  });

  testWidgets('rekap langsung tampil: grafik, mapel dan catatan, essay menunggu, materi dilipat', (tester) async {
    await http.runWithClient(() async {
      await buka(tester);

      expect(find.textContaining('1 essay menunggu penilaian'), findsOneWidget);
      expect(find.textContaining('Sudah lancar.'), findsOneWidget);
      expect(find.textContaining('Ulangan Pecahan'), findsOneWidget);
      expect(find.textContaining('Pecahan senilai'), findsNothing);
      await tester.tap(find.text('1 pertemuan'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Pecahan senilai'), findsOneWidget);
      expect(find.textContaining('Belum diisi'), findsOneWidget);

      final detail = diminta.lastWhere((u) => u.path.endsWith('/recap/detail'));
      expect(detail.queryParameters['student_id'], 's');
      expect(detail.queryParameters['class_id'], 'c');
      expect(diminta.any((u) => u.path.endsWith('/parent/progress-reports/recap/trend')), isTrue);
    }, server);
  });

  testWidgets('mengetuk batang grafik berpindah ke bulan itu tanpa menggeser jendela', (tester) async {
    await http.runWithClient(() async {
      await buka(tester);
      await tester.tap(find.byTooltip('${bulan(-1)}: 70').first);
      await tester.pumpAndSettle();

      expect(find.text(bulan(-1)), findsOneWidget);
      expect(diminta.lastWhere((u) => u.path.endsWith('/recap/trend')).queryParameters['period'],
          DateFormat('yyyy-MM').format(DateTime.now()));
    }, server);
  });

  testWidgets('siswa tidak mengirim student_id', (tester) async {
    await http.runWithClient(() async {
      await buka(tester, basePath: '/student/progress-reports');
      for (final akhiran in ['/recap/detail', '/recap/trend']) {
        final uri = diminta.lastWhere((u) => u.path.endsWith('/student/progress-reports$akhiran'));
        expect(uri.queryParameters.containsKey('student_id'), isFalse);
      }
    }, server);
  });

  testWidgets('orang tua dengan dua anak bisa berganti', (tester) async {
    final dua = [barisRekap, {...barisRekap, 'student_id': 'b', 'student_name': 'Bayu'}];
    await http.runWithClient(() async {
      await buka(tester);
      await tester.tap(find.widgetWithText(ChoiceChip, 'Bayu'));
      await tester.pumpAndSettle();
      expect(find.text('Bayu • Kelas 5A'), findsOneWidget);
      expect(diminta.lastWhere((u) => u.path.endsWith('/recap/detail')).queryParameters['student_id'], 'b');
    }, () => server(baris: dua));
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
