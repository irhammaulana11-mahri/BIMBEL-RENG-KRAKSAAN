import 'package:bimbel_reng/api/api_client.dart';
import 'package:bimbel_reng/utils/exam.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));

  test('waktu ujian berbahasa Indonesia dari kedua bentuk kiriman API', () {
    expect(waktuUjian('2027-03-10 12:05'), '10 Mar 2027, 12.05 WIB');
    expect(waktuUjian('2027-03-10T07:00'), '10 Mar 2027, 07.00 WIB');
    expect(waktuUjian(null), '-');
  });

  const answers = [
    {'answer_id': 'a', 'max_score': 10},
    {'answer_id': 'b', 'max_score': 5},
  ];

  test('nilai yang dikosongkan tidak dikirim sebagai nol', () {
    final grades = buildGrades(answers, {'a': '7,5', 'b': '  '}, {'a': ' Bagus ', 'b': ''});

    expect(grades, [
      {'answer_id': 'a', 'score': 7.5, 'feedback': 'Bagus'},
    ]);
  });

  test('nol yang diketik tetap dikirim', () {
    expect(buildGrades(answers, {'a': '0', 'b': ''}, {}).single['score'], 0);
  });

  test('menolak isian bukan angka, negatif, atau melebihi skor soal', () {
    for (final input in ['delapan', '-1', '11']) {
      expect(() => buildGrades(answers, {'a': input, 'b': ''}, {}), throwsA(isA<ApiException>()), reason: input);
    }
  });

  test('pesan server saat ujian sudah ditutup dikenali', () {
    expect(examClosed(ApiException('Ujian sudah dikumpulkan.', 422)), isTrue);
    expect(examClosed(ApiException('Waktu ujian sudah habis. Jawaban Anda telah dikumpulkan otomatis.', 422)), isTrue);
    expect(examClosed(ApiException('Pilihan jawaban tidak valid.', 422)), isFalse);
    expect(examClosed(ApiException('Tidak bisa terhubung ke server.')), isFalse);
  });

  test('keterangan pembahasan yang belum tampil', () {
    expect(reviewNotice({'status': 'SUBMITTED'}), 'Pembahasan tampil setelah tentor selesai menilai.');
    expect(reviewNotice({'status': 'GRADED', 'review_locked': true}), 'Kunci dan pembahasan tampil setelah ujian ditutup.');
    expect(reviewNotice({'status': 'GRADED', 'review_locked': true, 'review_available_at': '2027-03-10 12:00'}),
        'Kunci dan pembahasan tampil setelah ujian ditutup (10 Mar 2027, 12.00 WIB).');
  });

  test('menutup aktivitas ujian meminta konfirmasi', () {
    expect(closeExamConfirm({'type': 'EXAM'}), isNotNull);
    expect(closeExamConfirm({'type': 'MATERIAL'}), isNull);
  });
}
