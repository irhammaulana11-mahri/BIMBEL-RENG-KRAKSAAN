import 'package:flutter_test/flutter_test.dart';
import 'package:bimbel_reng/utils/report.dart';

void main() {
  test('persentase kosong ditampilkan sebagai "-", bukan 0%', () {
    expect(percentText(null), '-');
    expect(percentText(0), '0%');
    expect(percentText(33.3), '33.3%');
  });

  test('rekomendasi tanpa isian tidak ditampilkan', () {
    expect(hasRecommendation(null), isFalse);
    expect(hasRecommendation({'summary': '', 'strengths': [], 'developmental_note': ''}), isFalse);
    expect(hasRecommendation({'summary': '', 'parent_tips': ['Baca 10 menit']}), isTrue);
  });

  test('label AI hanya bila memang disusun AI', () {
    expect(recommendationDisclaimer(true), contains('bantuan AI'));
    expect(recommendationDisclaimer(false), 'Disusun oleh bimbel. Bukan diagnosis psikologis.');
  });

  test('catatan mapel: daftar bulanan pada semester, satu catatan pada rekap dan arsip', () {
    expect(subjectNotes({'notes': [{'period_label': 'Desember 2026', 'note': 'Lancar'}]}), ['Desember 2026: Lancar']);
    expect(subjectNotes({'note': 'Lancar', 'note_by': 'Budi'}), ['Budi: Lancar']);
    expect(subjectNotes({'note': null}), isEmpty);
  });

  test('sesi belum dicatat tidak dihitung tidak hadir', () {
    expect(recordedSessions({'held_sessions': 8, 'recorded_sessions': 6}), 6);
    expect(recordedSessions({'held_sessions': 4}), 4); // rapor lama
  });

  test('rata-rata nilai dalam persen', () {
    expect(averagePercent([{'score': 44, 'total_score': 50}, {'score': '60', 'total_score': 100}, {'score': null}]), '74%');
    expect(averagePercent([]), '-');
  });
}
