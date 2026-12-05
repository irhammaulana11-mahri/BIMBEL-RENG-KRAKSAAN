import 'dart:convert';

import 'package:bimbel_reng/widgets/location.dart';
import 'package:bimbel_reng/widgets/requests.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));

  Future<void> openDialog(WidgetTester tester, Map session) async {
    await tester.pumpWidget(MaterialApp(
      home: Builder(
        builder: (context) => TextButton(
          onPressed: () => showLocationRequestDialog(context, session, (_) async => null),
          child: const Text('buka'),
        ),
      ),
    ));
    await tester.tap(find.text('buka'));
    await tester.pumpAndSettle();
  }

  const base = {'subject_name': 'Matematika', 'session_date': '2026-12-07', 'start_time': '15:00'};

  testWidgets('kelas berisi lebih dari satu siswa diberi peringatan (orang tua)', (tester) async {
    await openDialog(tester, {...base, 'students_count': 3});
    expect(find.textContaining('Kelas ini berisi 3 siswa'), findsOneWidget);
  });

  testWidgets('ruang kerja tentor memakai total_students', (tester) async {
    await openDialog(tester, {...base, 'total_students': 2});
    expect(find.textContaining('Kelas ini berisi 2 siswa'), findsOneWidget);
  });

  testWidgets('kelas satu siswa tidak diberi peringatan', (tester) async {
    await openDialog(tester, {...base, 'students_count': 1});
    expect(find.textContaining('Kelas ini berisi'), findsNothing);
  });

  testWidgets('persetujuan lokasi yang dicabut tampil Dicabut, bukan Ditolak', (tester) async {
    FlutterSecureStorage.setMockInitialValues({});
    Map pengajuan(String id, bool revoked) => {
          'id': id,
          'status': 'REJECTED',
          'revoked': revoked,
          'location_name': 'Rumah nenek',
          'address': 'Jalan Uji',
          'reason': 'menginap',
          'latitude': -7.75,
          'longitude': 113.41,
          'session': {'subject_name': 'Matematika', 'class_name': 'Kelas 5A', 'session_date': '2026-12-07', 'start_time': '15:00'},
        };

    await http.runWithClient(() async {
      await tester.pumpWidget(const MaterialApp(home: MyRequestsScreen('/parent')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Lokasi sementara'));
      await tester.pumpAndSettle();

      expect(find.text('Dicabut'), findsOneWidget);
      expect(find.text('Ditolak'), findsOneWidget);
    }, () => MockClient((request) async => http.Response(
        jsonEncode({'data': request.url.path.endsWith('location-requests') ? [pengajuan('a', true), pengajuan('b', false)] : []}),
        200,
        headers: {'content-type': 'application/json'})));
  });
}
