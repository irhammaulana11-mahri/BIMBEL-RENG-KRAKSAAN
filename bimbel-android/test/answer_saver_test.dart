import 'dart:async';

import 'package:bimbel_reng/api/api_client.dart';
import 'package:bimbel_reng/utils/answer_saver.dart';
import 'package:bimbel_reng/utils/exam.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const typing = Duration(milliseconds: 800);

  testWidgets('menunda isian teks dan hanya mengirim nilai terakhir', (tester) async {
    final sent = <String?>[];
    final saver = AnswerSaver(save: (id, value) async => sent.add(value));

    saver.set('q1', 'a', delay: typing);
    saver.set('q1', 'ab', delay: typing);
    await tester.pump(const Duration(milliseconds: 799));
    expect(sent, isEmpty);

    await tester.pump(const Duration(milliseconds: 1));
    expect(sent, ['ab']);
  });

  testWidgets('satu permintaan per soal agar urutan tidak tertukar', (tester) async {
    final calls = <(String?, Completer<void>)>[];
    final saver = AnswerSaver(save: (id, value) {
      final done = Completer<void>();
      calls.add((value, done));
      return done.future;
    });

    saver.set('q1', 'A');
    saver.set('q1', 'B');
    await tester.pump();
    expect(calls.length, 1);

    calls[0].$2.complete();
    await tester.pump();
    expect(calls[1].$1, 'B');
    calls[1].$2.complete();
    await tester.pump();
    expect(saver.hasUnsaved, isFalse);
  });

  testWidgets('mengulang jawaban yang gagal sampai berhasil', (tester) async {
    var online = false;
    var attempts = 0;
    final saver = AnswerSaver(save: (id, value) async {
      attempts++;
      if (!online) throw ApiException('Tidak dapat terhubung ke server.');
    });

    saver.set('q1', 'A');
    await tester.pump();
    expect(saver.failed('q1'), isTrue);

    online = true;
    await tester.pump(const Duration(seconds: 5));
    expect(attempts, 2);
    expect(saver.hasUnsaved, isFalse);
    expect(saver.failed('q1'), isFalse);
  });

  testWidgets('flush mengirim yang tertunda dan melaporkan yang tetap gagal', (tester) async {
    final saver = AnswerSaver(save: (id, value) async {
      if (id == 'q2') throw ApiException('offline');
    });

    saver.set('q1', 'teks', delay: typing);
    saver.set('q2', 'teks', delay: typing);

    expect(await saver.flush(), ['q2']);
    await saver.dispose();
  });

  testWidgets('berhenti mengulang bila ujian sudah ditutup', (tester) async {
    var attempts = 0;
    var closed = 0;
    final saver = AnswerSaver(
      save: (id, value) async {
        attempts++;
        throw ApiException('Ujian sudah dikumpulkan.', 422);
      },
      isClosed: examClosed,
      onClosed: (_) => closed++,
    );

    saver.set('q1', 'A');
    await tester.pump(const Duration(minutes: 1));

    expect(attempts, 1);
    expect(closed, 1);
    expect(saver.hasUnsaved, isFalse);
  });

  test('sisa waktu dihitung dari batas waktu, bukan dari jumlah detak', () {
    final deadline = DateTime(2027, 3, 10, 9);
    expect(secondsLeft(deadline, DateTime(2027, 3, 10, 8, 59)), 60);
    expect(secondsLeft(deadline, DateTime(2027, 3, 10, 8, 59, 59, 200)), 1);
    expect(secondsLeft(deadline, DateTime(2027, 3, 10, 9, 5)), 0);
  });

  test('jam hitung mundur menampilkan jam bila lebih dari satu jam', () {
    expect(clockText(59), '00:59');
    expect(clockText(600), '10:00');
    expect(clockText(5400), '1:30:00');
  });

  test('percobaan yang diulang admin dianggap sudah ditutup', () {
    expect(examClosed(ApiException('Data tidak ditemukan.', 404)), isTrue);
  });
}
