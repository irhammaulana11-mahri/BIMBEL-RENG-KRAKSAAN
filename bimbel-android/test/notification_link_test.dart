import 'dart:convert';

import 'package:bimbel_reng/widgets/portal_shell.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

// Mengetuk notifikasi membuka tab yang sesuai dengan tautannya.

/// Isi tab yang mencatat berapa kali dimuat, untuk memastikan datanya disegarkan.
class IsiTagihan extends StatefulWidget {
  static int dimuat = 0;
  const IsiTagihan({super.key});

  @override
  State<IsiTagihan> createState() => _IsiTagihanState();
}

class _IsiTagihanState extends State<IsiTagihan> {
  @override
  void initState() {
    super.initState();
    IsiTagihan.dimuat++;
  }

  @override
  Widget build(BuildContext context) => const Text('isi tagihan');
}

http.Client server(String? link) => MockClient((request) async {
      final body = {
        'unread': 1,
        'data': [
          {'id': '1', 'title': 'Pembayaran diterima', 'message': 'ok', 'details': {}, 'link': link, 'read': false, 'created_at': '2026-10-29 10:00'},
        ],
      };
      return http.Response(jsonEncode(body), 200);
    });

Future<void> ketukNotifikasi(WidgetTester tester) async {
  await tester.pumpWidget(const MaterialApp(
    home: PortalShell(portalName: 'Orang Tua', tabs: [
      PortalTab('Beranda', Icons.home_outlined, Text('isi beranda')),
      PortalTab('Tagihan', Icons.receipt_long_outlined, IsiTagihan(), links: ['/parent/billing']),
    ]),
  ));
  await tester.pumpAndSettle();
  await tester.tap(find.byTooltip('Notifikasi'));
  await tester.pumpAndSettle();
  await tester.tap(find.text('Pembayaran diterima'));
  await tester.pumpAndSettle();
}

/// Lepas pohon widget agar timer lonceng berhenti.
Future<void> bersihkan(WidgetTester tester) => tester.pumpWidget(const SizedBox());

void main() {
  setUp(() => IsiTagihan.dimuat = 0);

  testWidgets('tautan yang dikenal membuka tabnya', (tester) async {
    await http.runWithClient(() async {
      await ketukNotifikasi(tester);
      expect(find.text('isi tagihan'), findsOneWidget);
      expect(find.text('Pembayaran diterima'), findsNothing);
      await bersihkan(tester);
    }, () => server('/parent/billing'));
  });

  testWidgets('tab yang pernah dibuka dimuat ulang', (tester) async {
    await http.runWithClient(() async {
      await tester.pumpWidget(const SizedBox());
      await ketukNotifikasi(tester);
      expect(IsiTagihan.dimuat, 1);
      await tester.tap(find.text('Beranda').last);
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Notifikasi'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pembayaran diterima'));
      await tester.pumpAndSettle();
      expect(IsiTagihan.dimuat, 2);
      await bersihkan(tester);
    }, () => server('/parent/billing'));
  });

  for (final link in <String?>['/admin/backups', null]) {
    testWidgets('tautan tanpa halaman di aplikasi tetap di daftar: $link', (tester) async {
      await http.runWithClient(() async {
        await ketukNotifikasi(tester);
        expect(find.text('Pembayaran diterima'), findsOneWidget);
        expect(IsiTagihan.dimuat, 0);
        await bersihkan(tester);
      }, () => server(link));
    });
  }

  testWidgets('tautan halaman di luar tab dibuka sebagai halaman baru', (tester) async {
    await http.runWithClient(() async {
      await tester.pumpWidget(MaterialApp(
        home: PortalShell(
          portalName: 'Orang Tua',
          tabs: const [PortalTab('Beranda', Icons.home_outlined, Text('isi beranda')), PortalTab('Profil', Icons.person_outline, Text('isi profil'))],
          pages: {'/parent/grades': (_) => const Scaffold(body: Text('halaman rapor'))},
        ),
      ));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Notifikasi'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pembayaran diterima'));
      await tester.pumpAndSettle();
      expect(find.text('halaman rapor'), findsOneWidget);
      await bersihkan(tester);
    }, () => server('/parent/grades'));
  });
}
