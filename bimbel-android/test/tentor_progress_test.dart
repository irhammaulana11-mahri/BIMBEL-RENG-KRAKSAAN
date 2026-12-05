import 'dart:convert';

import 'package:bimbel_reng/screens/tentor/tentor_progress.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';

// Catatan perkembangan yang belum disimpan tidak boleh hilang tanpa konfirmasi.

http.Client server() => MockClient((request) async => http.Response(
    jsonEncode({
      'data': [
        {
          'class_id': 'c', 'class_name': 'Kelas 5A', 'subject_id': 'm', 'subject_name': 'Matematika', 'notes_filled': 0,
          'students': [{'student_id': 'a', 'student_name': 'Ani', 'note': null, 'locked': false}],
        },
      ],
    }),
    200));

String bulan(int geser) =>
    DateFormat('MMMM yyyy', 'id_ID').format(DateTime(DateTime.now().year, DateTime.now().month + geser));

Future<void> buka(WidgetTester tester) async {
  await tester.pumpWidget(MaterialApp(
    home: Builder(
      builder: (context) => TextButton(
        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TentorProgressScreen())),
        child: const Text('masuk'),
      ),
    ),
  ));
  await tester.tap(find.text('masuk'));
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));

  testWidgets('ganti bulan dengan catatan belum disimpan minta konfirmasi', (tester) async {
    await http.runWithClient(() async {
      await buka(tester);
      await tester.enterText(find.byType(TextField), 'sudah paham');
      await tester.pump();

      await tester.tap(find.byIcon(Icons.chevron_left_rounded));
      await tester.pumpAndSettle();
      expect(find.text('Catatan belum disimpan'), findsOneWidget);
      await tester.tap(find.text('Batal'));
      await tester.pumpAndSettle();
      expect(find.text(bulan(0)), findsOneWidget);
      expect(find.text('sudah paham'), findsOneWidget);

      await tester.tap(find.byIcon(Icons.chevron_left_rounded));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Buang'));
      await tester.pumpAndSettle();
      expect(find.text(bulan(-1)), findsOneWidget);
      expect(find.text('sudah paham'), findsNothing);
    }, server);
  });

  testWidgets('kembali dengan catatan belum disimpan minta konfirmasi', (tester) async {
    await http.runWithClient(() async {
      await buka(tester);
      await tester.enterText(find.byType(TextField), 'sudah paham');
      await tester.pump();

      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Catatan belum disimpan'), findsOneWidget);
      await tester.tap(find.text('Buang'));
      await tester.pumpAndSettle();
      expect(find.text('masuk'), findsOneWidget);
    }, server);
  });

  testWidgets('tanpa perubahan langsung kembali', (tester) async {
    await http.runWithClient(() async {
      await buka(tester);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('masuk'), findsOneWidget);
    }, server);
  });

  testWidgets('pesan terkunci dari server ditampilkan', (tester) async {
    http.Client terkunci() => MockClient((request) async => request.method == 'PUT'
        ? http.Response(jsonEncode({'message': 'Rapor sudah diterbitkan untuk: Ani.'}), 422)
        : http.Response(jsonEncode({'data': [{'class_id': 'c', 'class_name': 'Kelas 5A', 'subject_id': 'm', 'subject_name': 'Matematika', 'notes_filled': 0, 'students': [{'student_id': 'a', 'student_name': 'Ani', 'note': null, 'locked': false}]}]}), 200));

    await http.runWithClient(() async {
      await buka(tester);
      await tester.enterText(find.byType(TextField), 'sudah paham');
      await tester.pump();
      await tester.tap(find.text('Simpan 1 catatan'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('Rapor sudah diterbitkan untuk: Ani.'), findsOneWidget);
      expect(find.text('sudah paham'), findsOneWidget);
    }, terkunci);
  });
}
