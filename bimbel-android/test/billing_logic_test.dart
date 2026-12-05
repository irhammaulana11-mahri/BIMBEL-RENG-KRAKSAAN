import 'package:bimbel_reng/utils/billing.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

Map<String, dynamic> bill(String id, String due, {String status = 'UNPAID', bool pending = false, List? payments}) =>
    {'id': id, 'due_date': due, 'status': status, 'has_pending_payment': pending, 'payments': payments ?? []};

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));
  final today = DateTime(2026, 12, 5, 21, 30);

  test('belum lunas di atas (paling lama dulu), lalu riwayat terbaru', () {
    final sorted = sortBills([
      bill('lunas-lama', '2026-09-10', status: 'PAID'),
      bill('des', '2026-12-10'),
      bill('lunas-baru', '2026-10-10', status: 'PAID'),
      bill('nov', '2026-11-10', status: 'PARTIAL'),
    ]);
    expect(sorted.map((b) => b['id']), ['nov', 'des', 'lunas-baru', 'lunas-lama']);
  });

  test('keterangan jatuh tempo', () {
    expect(dueLabel(bill('a', '2026-11-10'), today), (text: 'Lewat 25 hari', tone: DueTone.overdue));
    expect(dueLabel(bill('a', '2026-12-05'), today), (text: 'Jatuh tempo hari ini', tone: DueTone.soon));
    expect(dueLabel(bill('a', '2026-12-08'), today), (text: 'Jatuh tempo 3 hari lagi', tone: DueTone.soon));
    expect(dueLabel(bill('a', '2026-12-20'), today), (text: 'Jatuh tempo 20 Des 2026', tone: DueTone.normal));
    expect(dueLabel(bill('a', '2026-11-10', status: 'PAID'), today).tone, DueTone.normal);
  });

  test('alasan tolak hanya bila kiriman terakhir ditolak dan belum diganti', () {
    final rejected = {'status': 'REJECTED', 'reject_reason': 'Foto buram'};
    expect(lastRejection(bill('a', '2026-12-10', payments: [rejected])), 'Foto buram');
    expect(lastRejection(bill('a', '2026-12-10', pending: true, payments: [rejected])), isNull);
    expect(lastRejection(bill('a', '2026-12-10', payments: [{'status': 'CONFIRMED'}, rejected])), isNull);
    expect(lastRejection(bill('a', '2026-12-10', status: 'PAID', payments: [rejected])), isNull);
  });
}
