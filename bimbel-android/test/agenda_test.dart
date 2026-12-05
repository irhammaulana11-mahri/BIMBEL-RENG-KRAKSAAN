import 'dart:convert';

import 'package:bimbel_reng/screens/parent/parent_home.dart';
import 'package:bimbel_reng/screens/student/student_home.dart';
import 'package:bimbel_reng/screens/tentor/tentor_home.dart';
import 'package:bimbel_reng/utils/agenda.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';

// Agenda jadwal sama susunannya di ketiga portal dan sama dengan web.

String iso(int offset) => DateFormat('yyyy-MM-dd').format(DateTime.now().add(Duration(days: offset)));

Map<String, Object?> sesi({String? tanggal, Map<String, Object?> extra = const {}}) => {
      'id': 's1', 'session_date': tanggal ?? iso(1), 'start_time': '15:00', 'end_time': '16:30', 'status': 'SCHEDULED',
      'subject_name': 'Matematika', 'class_name': 'Kelas 5A', 'class_type': 'REGULER', 'meeting_no': 3, ...extra,
    };

Future<void> tampilkan(WidgetTester tester, Widget home, Map<String, Object> routes, List<Uri> calls,
    Future<void> Function() periksa) async {
  tester.view.physicalSize = const Size(360, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  FlutterSecureStorage.setMockInitialValues({});
  final client = MockClient((request) async {
    calls.add(request.url);
    final match = routes.entries.where((e) => request.url.path.endsWith(e.key));
    final body = match.isEmpty ? {'data': [], 'unread': 0} : match.first.value;
    return http.Response(jsonEncode(body), 200, headers: {'content-type': 'application/json'});
  });
  await http.runWithClient(() async {
    await tester.pumpWidget(MaterialApp(home: home));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Jadwal'));
    await tester.pumpAndSettle();
    await periksa();
    await tester.pumpWidget(const SizedBox());
  }, () => client);
}

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));

  test('rentang, pengelompokan, dan judul tanggal sama dengan web', () {
    final today = DateTime(2026, 12, 5);
    expect(agendaRange('upcoming', today, today), ('2026-12-05', '2027-01-04'));
    expect(agendaRange('history', today, today), ('2026-11-05', '2026-12-04'));
    expect(agendaRange('month', DateTime(2027, 2), today), ('2027-02-01', '2027-02-28'));

    final days = groupByDay([
      {'session_date': '2026-12-03', 'start_time': '15:00'},
      {'session_date': '2026-12-04', 'start_time': '16:00'},
      {'session_date': '2026-12-04', 'start_time': '08:00'},
    ], 'history');
    expect([for (final d in days) d.$1], ['2026-12-04', '2026-12-03']);
    expect([for (final s in days.first.$2) s['start_time']], ['08:00', '16:00']);

    expect(dayHeading('2026-12-05', today), 'Hari ini · Sabtu, 5 Des');
    expect(dayHeading('2026-12-06', today), 'Besok · Minggu, 6 Des');
    expect(dayHeading('2027-01-04', today), 'Senin, 4 Jan 2027');
  });

  testWidgets('siswa: tab agenda, judul tanggal, dan Riwayat memuat rentang lampau', (tester) async {
    final calls = <Uri>[];
    await tampilkan(tester, const StudentHome(), {'/student/dashboard': {'data': {}}, '/student/exams': {'data': {}}, '/student/sessions': {'data': [sesi()]}}, calls, () async {
      expect(find.text('Mendatang'), findsOneWidget);
      expect(find.textContaining('Besok ·'), findsOneWidget);
      expect(find.text('Matematika'), findsOneWidget);

      await tester.tap(find.text('Riwayat'));
      await tester.pumpAndSettle();
      final last = calls.lastWhere((u) => u.path.endsWith('/student/sessions'));
      expect(last.queryParameters, {'from': iso(-30), 'to': iso(-1)});
    });
  });

  testWidgets('orang tua: ketuk sesi membuka yang dibahas beserta materinya', (tester) async {
    final calls = <Uri>[];
    final child = {'id': 'a', 'name': 'Ani', 'attendance_status': 'HADIR'};
    await tampilkan(tester, const ParentHome(), {
      '/parent/dashboard': {'data': {}},
      '/parent/schedules': {'data': [sesi(extra: {'children': [child]})], 'children': [child]},
      '/parent/sessions/s1': {
        'data': sesi(extra: {
          'children': [child],
          'activities': [{'id': 'x', 'type': 'MATERIAL', 'title': 'Pecahan senilai', 'status': 'COMPLETED',
            'material': {'id': 'm1', 'title': 'Mengenal Pecahan', 'material_type': 'DOCUMENT', 'file_path': 'materials/a.pdf'}}],
        })
      },
    }, calls, () async {
      expect(find.text('Pengajuan saya'), findsOneWidget);
      await tester.tap(find.text('Matematika'));
      await tester.pumpAndSettle();
      expect(find.text('Pecahan senilai'), findsOneWidget);
      expect(find.text('Mengenal Pecahan'), findsOneWidget);
      expect(find.text('Ani'), findsWidgets);
    });
  });

  testWidgets('tentor: penanda absensi dan Riwayat memakai mode riwayat', (tester) async {
    final calls = <Uri>[];
    await tampilkan(tester, const TentorHome(), {
      '/tentor/dashboard': {'data': {}},
      '/tentor/schedules': {'data': [sesi(tanggal: iso(-1), extra: {'status': 'COMPLETED', 'attendance_missing': 1, 'total_students': 2, 'location': 'Cabang Kraksaan'})]},
    }, calls, () async {
      expect(calls.lastWhere((u) => u.path.endsWith('/tentor/schedules')).queryParameters['filter_mode'], 'mendatang');
      expect(find.text('Absensi belum lengkap (1)'), findsOneWidget);
      expect(find.text('Pertemuan 3 • 2 siswa'), findsOneWidget);

      await tester.tap(find.text('Riwayat'));
      await tester.pumpAndSettle();
      expect(calls.lastWhere((u) => u.path.endsWith('/tentor/schedules')).queryParameters['filter_mode'], 'riwayat');
    });
  });
}
