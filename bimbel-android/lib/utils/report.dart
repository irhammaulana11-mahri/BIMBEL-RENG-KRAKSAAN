/// Aturan tampilan rapor, sama dengan web (utils/report.js).
String percentText(dynamic value) => value == null ? '-' : '$value%';

bool hasRecommendation(dynamic recommendation) =>
    recommendation is Map && recommendation.values.any((v) => (v is String || v is List) && v.isNotEmpty);

String recommendationDisclaimer(bool fromAi) => fromAi
    ? 'Disusun dengan bantuan AI dan ditinjau pihak bimbel. Bukan diagnosis psikologis.'
    : 'Disusun oleh bimbel. Bukan diagnosis psikologis.';

/// Catatan tentor satu mapel: rapor semester berisi daftar per bulan, rekap dan arsip satu catatan.
List<String> subjectNotes(Map subject) {
  String line(dynamic head, dynamic note) => head == null ? '$note' : '$head: $note';
  final notes = subject['notes'];
  if (notes is List) return [for (final n in notes) line(n['period_label'], n['note'])];
  final note = subject['note'];
  return note == null || '$note'.isEmpty ? [] : [line(subject['note_by'], note)];
}

/// Sesi yang absensinya tercatat; rapor yang dibekukan sebelum aturan ini tidak menyimpannya.
int recordedSessions(Map row) => (row['recorded_sessions'] ?? row['held_sessions'] ?? 0) as int;

/// Rata-rata ujian yang sudah dinilai dalam persen, karena skala tiap ujian berbeda.
String averagePercent(List results) {
  final values = <double>[];
  for (final r in results) {
    final score = num.tryParse('${r['score']}');
    if (score == null) continue;
    final total = num.tryParse('${r['total_score']}') ?? 0;
    values.add(score / (total == 0 ? 100 : total) * 100);
  }
  if (values.isEmpty) return '-';
  final average = (values.reduce((a, b) => a + b) / values.length * 10).round() / 10;
  return '${average == average.roundToDouble() ? average.toInt() : average}%';
}
