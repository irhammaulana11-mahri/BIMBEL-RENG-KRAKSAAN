import 'dart:convert';

import 'package:bimbel_reng/api/api_client.dart';
import 'package:bimbel_reng/auth/auth_state.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

/// Server tiruan: login dengan peran [role]; mencatat jalur yang dipanggil.
Future<T> denganServer<T>(String role, List<String> calls, Future<T> Function() body) => http.runWithClient(
      body,
      () => MockClient((request) async {
        calls.add(request.url.path);
        final user = {'name': 'Pengguna Uji', 'role': {'role_name': role}};
        final data = switch (request.url.path) {
          '/api/login' => {'token': 'token-baru', 'user': user},
          '/api/profile' => user,
          _ => {'success': true},
        };
        return http.Response(jsonEncode(data), 200);
      }),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  test('login menyimpan token, logout mencabut dan menghapusnya', () async {
    final calls = <String>[];
    final auth = AuthState();
    await denganServer('orang_tua', calls, () => auth.login(' ortu@uji.test ', 'rahasia'));
    expect(auth.role, 'orang_tua');
    expect(await api.loadToken(), 'token-baru');

    await denganServer('orang_tua', calls, auth.logout);
    expect(auth.role, isNull);
    expect(await api.loadToken(), isNull);
    expect(calls, contains('/api/logout'));
  });

  test('peran yang tidak didukung ditolak dan tokennya dicabut', () async {
    final calls = <String>[];
    final auth = AuthState();

    await expectLater(denganServer('tamu', calls, () => auth.login('x@uji.test', 'rahasia')), throwsA(isA<ApiException>()));

    expect(auth.user, isNull);
    expect(await api.loadToken(), isNull);
    expect(calls, ['/api/login', '/api/logout']);
  });

  test('pesan validasi server diteruskan ke pengguna', () async {
    final hasil = http.runWithClient(
      () => api.post('/x'),
      () => MockClient((_) async => http.Response(jsonEncode({'errors': {'amount': ['Nominal melebihi tagihan.']}}), 422)),
    );

    await expectLater(hasil, throwsA(isA<ApiException>().having((e) => e.message, 'message', 'Nominal melebihi tagihan.')));
  });
}
