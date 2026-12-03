import 'package:bimbel_reng/widgets/common.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:url_launcher_platform_interface/link.dart';
import 'package:url_launcher_platform_interface/url_launcher_platform_interface.dart';

// Regresi AND-003: openUrl() hanya membuka tautan http/https.

class PeluncurTiruan extends UrlLauncherPlatform {
  final diluncurkan = <String>[];

  @override
  LinkDelegate? get linkDelegate => null;

  @override
  Future<bool> launchUrl(String url, LaunchOptions options) async {
    diluncurkan.add(url);
    return true;
  }
}

const pesanTolak = 'Tautan tidak dapat dibuka.';

Future<PeluncurTiruan> buka(WidgetTester tester, String? url) async {
  final peluncur = PeluncurTiruan();
  UrlLauncherPlatform.instance = peluncur;
  late BuildContext context;
  await tester.pumpWidget(MaterialApp(
    home: Scaffold(body: Builder(builder: (c) {
      context = c;
      return const SizedBox();
    })),
  ));
  await openUrl(context, url);
  await tester.pump();
  return peluncur;
}

void main() {
  for (final url in ['https://contoh.test/a', 'http://contoh.test', 'HTTPS://CONTOH.TEST']) {
    testWidgets('diizinkan: $url', (tester) async {
      expect((await buka(tester, url)).diluncurkan, hasLength(1));
      expect(find.text(pesanTolak), findsNothing);
    });
  }

  for (final url in <String?>[
    'javascript:alert(1)',
    'file:///sdcard/x',
    'intent://x#Intent;end',
    'content://x/y',
    'tel:123',
    'data:text/html,x',
    'contoh.test/tanpa-skema',
    '://rusak',
    '',
    null,
  ]) {
    testWidgets('ditolak: $url', (tester) async {
      expect((await buka(tester, url)).diluncurkan, isEmpty);
      expect(find.text(pesanTolak), findsOneWidget);
    });
  }
}
