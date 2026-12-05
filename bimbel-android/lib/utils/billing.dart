import 'package:intl/intl.dart';

// Urutan dan keterangan tagihan orang tua; padanan bimbel-web/src/utils/billing.js.

const _open = ['UNPAID', 'PARTIAL'];

enum DueTone { overdue, soon, normal }

/// Belum lunas dulu (paling lama jatuh tempo di atas), lalu riwayat dari yang terbaru.
List sortBills(List bills) => [...bills]..sort((a, b) {
    final aOpen = _open.contains(a['status']);
    if (aOpen != _open.contains(b['status'])) return aOpen ? -1 : 1;
    final byDue = '${a['due_date']}'.compareTo('${b['due_date']}');
    return aOpen ? byDue : -byDue;
  });

/// Keterangan jatuh tempo satu tagihan; "soon" = 3 hari atau kurang, sama dengan pengingat.
({String text, DueTone tone}) dueLabel(Map bill, DateTime today) {
  final due = DateTime.tryParse('${bill['due_date']}');
  if (due == null) return (text: 'Jatuh tempo -', tone: DueTone.normal);
  final left = DateTime.utc(due.year, due.month, due.day)
      .difference(DateTime.utc(today.year, today.month, today.day))
      .inDays;
  if (_open.contains(bill['status']) && left <= 3) {
    if (left < 0) return (text: 'Lewat ${-left} hari', tone: DueTone.overdue);
    return (text: left == 0 ? 'Jatuh tempo hari ini' : 'Jatuh tempo $left hari lagi', tone: DueTone.soon);
  }
  return (text: 'Jatuh tempo ${DateFormat('d MMM y', 'id_ID').format(due)}', tone: DueTone.normal);
}

/// Alasan penolakan bila kiriman terakhir ditolak dan belum diganti; payments urut terbaru dulu.
String? lastRejection(Map bill) {
  final payments = bill['payments'] as List? ?? [];
  if (!_open.contains(bill['status']) || bill['has_pending_payment'] == true || payments.isEmpty) return null;
  final last = payments.first as Map;
  return last['status'] == 'REJECTED' ? last['reject_reason'] as String? : null;
}
