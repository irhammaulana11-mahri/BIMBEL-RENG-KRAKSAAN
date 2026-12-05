/// Hitungan tampilan perkembangan, sama dengan web (utils/progress.js).
library;

/// Grafik tidak ikut bergeser saat batangnya diketuk; baru mundur bila bulan terpilih di luar jendela.
DateTime trendEndMonth(DateTime selected, DateTime current) =>
    selected.isBefore(DateTime(current.year, current.month - 5)) ? selected : current;

/// Tinggi batang 0–1. Tanpa data = tidak digambar; nol tetap tampak sebagai garis tipis.
double barFraction(dynamic value) => value == null ? 0 : (num.parse('$value') / 100).clamp(0.02, 1).toDouble();

num? scoreChange(dynamic current, dynamic previous) {
  if (current == null || previous == null) return null;
  final change = ((num.parse('$current') - num.parse('$previous')) * 10).round() / 10;
  return change == change.roundToDouble() ? change.toInt() : change;
}

Map<String, String> studentChoices(List rows) => {for (final r in rows) '${r['student_id']}': '${r['student_name']}'};

Map<String, String> classChoices(List rows, String studentId) => {
      for (final r in rows)
        if ('${r['student_id']}' == studentId) '${r['class_id']}': '${r['class_name']}',
    };

/// Baris rekap yang ditampilkan: sesuai pilihan, kalau tidak ada yang punya data lebih dulu.
Map? pickRecapRow(List rows, String? studentId, String? classId) {
  final mine = [for (final r in rows) if (studentId == null || '${r['student_id']}' == studentId) r as Map];
  final pool = mine.isNotEmpty ? mine : rows.cast<Map>();
  if (pool.isEmpty) return null;
  return pool.where((r) => '${r['class_id']}' == classId).firstOrNull ??
      pool.where((r) => r['has_data'] == true).firstOrNull ??
      pool.first;
}

bool _filled(dynamic s) => '${s['note'] ?? ''}'.isNotEmpty;
bool _unfilled(dynamic s) => !_filled(s) && s['locked'] != true;

({int total, int filled, int empty}) noteSummary(List groups) {
  final students = [for (final g in groups) ...(g['students'] as List? ?? [])];
  return (total: students.length, filled: students.where(_filled).length, empty: students.where(_unfilled).length);
}

/// `shown` = siswa yang digambar; `students` tetap lengkap agar ketikan yang tersaring tidak hilang.
List<Map> visibleNoteGroups(List groups, bool onlyEmpty) => [
      for (final g in groups)
        {
          ...g as Map,
          'shown': [for (final s in g['students'] as List? ?? []) if (!onlyEmpty || _unfilled(s)) s],
        },
    ].where((g) => (g['shown'] as List).isNotEmpty).toList();
