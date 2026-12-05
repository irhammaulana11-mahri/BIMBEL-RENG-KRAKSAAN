import 'dart:convert';

import 'package:bimbel_reng/screens/tentor/tentor_workspace.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';

/// Absensi siswa di ruang kerja tentor: ada keterangan, tidak hilang saat aktivitas dijalankan,
/// dan sesi tidak bisa diakhiri selama masih ada isian yang belum disimpan.
void main() {
  testWidgets('isian absensi dan keterangan bertahan sampai disimpan', (tester) async {
    tester.view.physicalSize = const Size(1080, 4000);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await initializeDateFormatting('id_ID');
    FlutterSecureStorage.setMockInitialValues({});
    final posts = <String, Map>{};
    var ended = false;

    final workspace = {
      'status': 'IN_PROGRESS',
      'subject_name': 'Matematika',
      'class_name': 'Kelas 5A',
      'attendance_target': {'requires_gps': false},
      'students': [
        {'id': 's1', 'student_id': 's1', 'full_name': 'Ani', 'attendance_status': 'BELUM', 'note': ''},
      ],
      'activities': [
        {'id': 'a1', 'title': 'Diskusi', 'type': 'DISCUSSION', 'status': 'READY'},
      ],
    };

    await http.runWithClient(() async {
      await tester.pumpWidget(const MaterialApp(home: TentorWorkspaceScreen('x')));
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(ChoiceChip, 'Izin'));
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextFormField, 'Keterangan'), 'Acara keluarga');

      await tester.tap(find.text('Mulai'));
      await tester.pumpAndSettle();
      expect(tester.widget<ChoiceChip>(find.widgetWithText(ChoiceChip, 'Izin')).selected, isTrue);
      expect(find.text('Acara keluarga'), findsOneWidget);

      await tester.tap(find.text('Akhiri sesi'));
      await tester.pumpAndSettle();
      expect(find.text('Absensi siswa belum disimpan. Simpan dulu sebelum mengakhiri sesi.'), findsOneWidget);
      expect(ended, isFalse);

      await tester.tap(find.text('Simpan absensi'));
      await tester.pumpAndSettle();
      expect(posts['/api/tentor/sessions/x/attendance']!['attendances'], [
        {'student_id': 's1', 'attendance_status': 'IZIN', 'note': 'Acara keluarga'},
      ]);
    }, () => MockClient((request) async {
          final path = request.url.path;
          if (path.endsWith('/workspace')) return http.Response(jsonEncode({'data': workspace}), 200);
          if (path.endsWith('/end')) ended = true;
          if (request.method == 'POST') posts[path] = jsonDecode(request.body) as Map;
          return http.Response(jsonEncode({'success': true}), 200);
        }));
  });
}
