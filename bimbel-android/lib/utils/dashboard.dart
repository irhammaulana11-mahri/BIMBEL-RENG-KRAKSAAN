import 'package:intl/intl.dart';

// Keterangan dashboard; padanan bimbel-web/src/utils/dashboard.js.

/// Keterangan tagihan orang tua dan tombolnya; null bila tidak ada tagihan terbuka.
({String text, String action, bool overdue})? dueNote(Map summary) {
  final open = (summary['open_invoices_count'] ?? 0) as num;
  final overdue = (summary['overdue_count'] ?? 0) as num;
  final pending = (summary['pending_proof_count'] ?? 0) as num;
  if (open == 0) return null;
  final waiting = pending > 0 ? '$pending bukti sedang diperiksa' : null;
  // Semua sudah dikirim buktinya: tidak ada lagi yang perlu dibayar sekarang
  if (pending >= open) return (text: waiting!, action: 'Lihat status', overdue: overdue > 0);
  final main = overdue > 0 ? '$overdue dari $open tagihan lewat jatuh tempo' : '$open tagihan belum lunas';
  return (text: [main, ?waiting].join(' • '), action: 'Bayar', overdue: overdue > 0);
}

/// "Hari ini 15:00", "Besok 15:00", atau "Sen, 7 Des 15:00". Tanggal API sudah WIB.
String sessionWhen(Map session, DateTime today) {
  final date = DateTime.tryParse('${session['session_date']}');
  if (date == null) return '${session['start_time'] ?? '-'}';
  final gap = DateTime.utc(date.year, date.month, date.day).difference(DateTime.utc(today.year, today.month, today.day)).inDays;
  final day = gap == 0 ? 'Hari ini' : gap == 1 ? 'Besok' : DateFormat('EEE, d MMM', 'id_ID').format(date);
  return '$day ${session['start_time']}';
}
