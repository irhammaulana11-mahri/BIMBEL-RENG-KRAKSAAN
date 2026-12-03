import 'package:bimbel_reng/api/api_client.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

// Regresi AND-001: ApiClient.download() menangani sesi habis dan error jaringan.

/// Jalankan download() dengan server tiruan yang selalu menjawab [status].
Future<http.Response> unduh(int status) => http.runWithClient(
      () => api.download('/berkas'),
      () => MockClient((_) async => http.Response('isi', status)),
    );

Matcher gagal(String pesan, [int? status]) => throwsA(isA<ApiException>()
    .having((e) => e.message, 'message', contains(pesan))
    .having((e) => e.status, 'status', status));

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  var sesiBerakhir = 0;

  setUp(() async {
    FlutterSecureStorage.setMockInitialValues({});
    sesiBerakhir = 0;
    api.onUnauthorized = () => sesiBerakhir++;
    await api.saveToken('token-uji');
  });

  test('200 mengembalikan isi berkas', () async {
    expect((await unduh(200)).body, 'isi');
    expect(sesiBerakhir, 0);
  });

  for (final status in [401, 419]) {
    test('$status: token dihapus dan aplikasi diberi tahu', () async {
      await expectLater(unduh(status), gagal('Sesi berakhir', status));
      expect(sesiBerakhir, 1);
      expect(await api.loadToken(), isNull);
    });
  }

  for (final status in [403, 404, 500]) {
    test('$status: gagal unduh, sesi tetap', () async {
      await expectLater(unduh(status), gagal('Berkas tidak dapat diunduh', status));
      expect(sesiBerakhir, 0);
      expect(await api.loadToken(), 'token-uji');
    });
  }

  test('jaringan putus: pesan koneksi, sesi tetap', () async {
    final hasil = http.runWithClient(
      () => api.download('/berkas'),
      () => MockClient((_) async => throw http.ClientException('putus')),
    );
    await expectLater(hasil, gagal('Tidak dapat terhubung'));
    expect(sesiBerakhir, 0);
    expect(await api.loadToken(), 'token-uji');
  });
}
