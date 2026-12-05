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
