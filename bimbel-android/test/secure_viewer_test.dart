import 'dart:typed_data';

import 'package:bimbel_reng/widgets/secure_viewer.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

// Materi ditampilkan di dalam aplikasi: tangkapan layar diblokir selama penampil terbuka.

void main() {
  final panggilan = <String>[];

  setUp(() {
    panggilan.clear();
    TestWidgetsFlutterBinding.ensureInitialized();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(secureChannel, (call) async {
      panggilan.add('${call.method}:${call.method == 'secure' ? call.arguments : ''}');
      return null;
    });
  });

  test('jenis penampil ditentukan dari tipe berkas', () {
    expect(viewerKind('application/pdf'), ViewerKind.pdf);
    expect(viewerKind('image/jpeg; charset=binary'), ViewerKind.image);
    expect(viewerKind('application/msword'), ViewerKind.unsupported);
    expect(viewerKind(null), ViewerKind.unsupported);
  });

  test('watermark berisi akun yang login', () {
    expect(watermarkLabel({'name': 'Citra', 'email': 'citra@uji.id'}), 'RENG KRAKSAAN · Citra · citra@uji.id');
    expect(watermarkLabel(null), 'RENG KRAKSAAN');
  });

  testWidgets('tangkapan layar diblokir saat dibuka dan dilepas saat ditutup', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: SecureViewerScreen(
        title: 'Modul',
        watermark: 'uji',
        load: () async => (Uint8List(0), 'application/msword'),
      ),
    ));
    await tester.pumpAndSettle();

    expect(panggilan, contains('secure:true'));
    expect(find.textContaining('tidak dapat ditampilkan'), findsOneWidget);

    await tester.pumpWidget(const MaterialApp(home: SizedBox()));
    expect(panggilan.last, 'secure:false');
  });

  testWidgets('kegagalan unduh ditampilkan sebagai pesan', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: SecureViewerScreen(title: 'Modul', watermark: 'uji', load: () async => throw Exception('Berkas tidak dapat diunduh (403).')),
    ));
    await tester.pumpAndSettle();

    expect(find.textContaining('403'), findsOneWidget);
  });
}
