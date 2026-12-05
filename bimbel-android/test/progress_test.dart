import 'package:bimbel_reng/utils/progress.dart';
import 'package:flutter_test/flutter_test.dart';

// Sama dengan web (utils/progress.test.js).

final rows = [
  {'student_id': 'a', 'student_name': 'Ani', 'class_id': '1', 'class_name': '5A', 'has_data': false},
  {'student_id': 'a', 'student_name': 'Ani', 'class_id': '2', 'class_name': 'Olimpiade', 'has_data': true},
  {'student_id': 'b', 'student_name': 'Bima', 'class_id': '1', 'class_name': '5A', 'has_data': true},
];

final groups = [
  {'class_id': '1', 'students': [
    {'student_id': 'a', 'note': 'Baik', 'locked': false},
    {'student_id': 'b', 'note': null, 'locked': false},
    {'student_id': 'c', 'note': null, 'locked': true},
  ]},
  {'class_id': '3', 'students': []},
];

void main() {
  test('jendela grafik baru mundur bila bulan terpilih di luar enam bulan terakhir', () {
    final kini = DateTime(2026, 12);
    expect(trendEndMonth(DateTime(2026, 7), kini), DateTime(2026, 12));
    expect(trendEndMonth(DateTime(2026, 6), kini), DateTime(2026, 6));
  });

  test('tinggi batang dan selisih nilai', () {
    expect(barFraction(null), 0);
    expect(barFraction(0), 0.02);
    expect(barFraction(130), 1);
    expect(scoreChange(74, 66), 8);
    expect(scoreChange(70.2, 72), -1.8);
    expect(scoreChange(74, null), isNull);
  });

  test('pilihan anak dan kelas, jatuh ke baris yang ada datanya', () {
    expect(studentChoices(rows), {'a': 'Ani', 'b': 'Bima'});
    expect(classChoices(rows, 'a'), {'1': '5A', '2': 'Olimpiade'});
    expect(pickRecapRow(rows, 'a', '1'), rows[0]);
    expect(pickRecapRow(rows, null, null), rows[1]);
    expect(pickRecapRow(rows, 'a', '9'), rows[1]);
    expect(pickRecapRow([], 'a', '1'), isNull);
  });

  test('ringkasan catatan, kelas kosong disembunyikan, dan saringan belum diisi', () {
    expect(noteSummary(groups), (total: 3, filled: 1, empty: 1));
    expect(visibleNoteGroups(groups, false).length, 1);
    final saring = visibleNoteGroups(groups, true).single;
    expect((saring['shown'] as List).map((s) => s['student_id']), ['b']);
    expect((saring['students'] as List).length, 3);
  });
}
