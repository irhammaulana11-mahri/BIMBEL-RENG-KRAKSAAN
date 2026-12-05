import 'package:intl/intl.dart';

import '../api/api_client.dart';

/// Nilai essay yang dikirim tentor. Kolom yang dikosongkan dilewati (bukan nol),
/// agar essay yang belum dinilai tidak dianggap bernilai 0.
List<Map<String, dynamic>> buildGrades(List answers, Map<String, String> scores, Map<String, String> feedbacks) {
  final grades = <Map<String, dynamic>>[];
  for (final a in answers) {
    final id = '${a['answer_id']}';
    final input = (scores[id] ?? '').trim();
    if (input.isEmpty) continue;

    final max = num.tryParse('${a['max_score']}') ?? 0;
    final score = num.tryParse(input.replaceAll(',', '.'));
    if (score == null || score < 0 || score > max) {
      throw ApiException('Nilai harus angka 0 sampai $max.');
    }

    final feedback = (feedbacks[id] ?? '').trim();
    grades.add({'answer_id': id, 'score': score, 'feedback': feedback.isEmpty ? null : feedback});
  }
  return grades;
}

/// Server tidak menerima jawaban lagi: sudah dikumpulkan, waktu habis, atau percobaannya diulang Admin.
bool examClosed(Object error) =>
    error is ApiException &&
    (error.status == 404 ||
        (error.status == 422 && RegExp('habis|dikumpulkan', caseSensitive: false).hasMatch(error.message)));

String reviewNotice(Map result) {
  if (result['review_locked'] != true) return 'Pembahasan tampil setelah tentor selesai menilai.';

  final at = result['review_available_at'];
  return at == null
      ? 'Kunci dan pembahasan tampil setelah ujian ditutup.'
      : 'Kunci dan pembahasan tampil setelah ujian ditutup (${waktuUjian(at)}).';
}

/// Konfirmasi tambahan sebelum menutup aktivitas ujian; null untuk aktivitas lain.
String? closeExamConfirm(Map activity) => activity['type'] == 'EXAM'
    ? 'Tutup ujian ini? Jawaban siswa yang masih mengerjakan akan langsung dikumpulkan.'
    : null;

/// Sisa detik menurut batas waktu, sehingga tetap benar walau aplikasi sempat di latar belakang.
int secondsLeft(DateTime deadline, DateTime now) {
  final ms = deadline.difference(now).inMilliseconds;
  return ms <= 0 ? 0 : (ms / 1000).ceil();
}

String clockText(int seconds) {
  String pad(int n) => n.toString().padLeft(2, '0');
  final h = seconds ~/ 3600, m = (seconds % 3600) ~/ 60, s = seconds % 60;
  return h > 0 ? '$h:${pad(m)}:${pad(s)}' : '${pad(m)}:${pad(s)}';
}

/// "2027-03-10 12:00" atau "2027-03-10T12:00" (WIB) -> "10 Mar 2027, 12.00 WIB".
String waktuUjian(dynamic value) {
  final d = DateTime.tryParse('${value ?? ''}');
  return d == null ? '-' : '${DateFormat('d MMM yyyy, HH.mm', 'id_ID').format(d)} WIB';
}
