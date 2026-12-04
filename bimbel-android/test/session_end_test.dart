import 'dart:convert';

import 'package:bimbel_reng/api/api_client.dart';
import 'package:bimbel_reng/auth/auth_state.dart';
import 'package:bimbel_reng/main.dart';
import 'package:bimbel_reng/screens/login_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';

/// Sesi bisa berakhir saat pengguna berada di halaman dalam (token kedaluwarsa, akun dinonaktifkan).
/// Halaman itu tidak boleh tetap tampil di atas layar login.
void main() {
  testWidgets('sesi berakhir menutup semua halaman dalam dan dialog', (tester) async {
    await initializeDateFormatting('id_ID');
    FlutterSecureStorage.setMockInitialValues({'auth_token': 'token-lama'});
    await api.saveToken('token-lama');
    var kedaluwarsa = false;

    await http.runWithClient(() async {
      await auth.init();
      await tester.pumpWidget(const BimbelApp());
      await tester.pumpAndSettle();

      final nav = tester.state<NavigatorState>(find.byType(Navigator).first);
      nav.push(MaterialPageRoute(builder: (_) => const Scaffold(body: Text('DATA HALAMAN DALAM'))));
      await tester.pumpAndSettle();
      showDialog<void>(context: nav.context, builder: (_) => const AlertDialog(title: Text('DIALOG TERBUKA')));
      await tester.pumpAndSettle();

      kedaluwarsa = true;
      await expectLater(api.get('/profile'), throwsA(isA<ApiException>()));
      await tester.pumpAndSettle();

      expect(find.text('DATA HALAMAN DALAM'), findsNothing);
      expect(find.text('DIALOG TERBUKA'), findsNothing);
      expect(find.byType(LoginScreen), findsOneWidget);
      expect(find.text('Sesi berakhir. Silakan login kembali.'), findsOneWidget);
      expect(tester.state<NavigatorState>(find.byType(Navigator).first).canPop(), isFalse);
    }, () => MockClient((request) async {
          if (kedaluwarsa) return http.Response(jsonEncode({'message': 'Unauthenticated.'}), 401);
          if (request.url.path == '/api/profile') {
            return http.Response(jsonEncode({'name': 'Uji', 'role': {'role_name': 'admin'}}), 200);
          }
          return http.Response(jsonEncode({'message': 'tidak dipakai'}), 500);
        }));
  });
}
