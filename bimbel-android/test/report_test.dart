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
    expect(recommendationDisclaimer(false), 'Disusun oleh pihak bimbel. Bukan diagnosis psikologis.');
  });
}
