import 'package:bimbel_reng/widgets/common.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));

  test('rupiah tanpa desimal dan aman untuk nilai kosong', () {
    expect(rupiah(310800).replaceAll(' ', ' '), 'Rp 310.800');
    expect(rupiah(null).replaceAll(' ', ' '), 'Rp 0');
    expect(rupiah('abc').replaceAll(' ', ' '), 'Rp 0');
  });

  test('tanggal dan periode berbahasa Indonesia', () {
    expect(tanggal('2026-10-27'), 'Sel, 27 Okt 2026');
    expect(tanggal('2026-10-27', withDay: false), '27 Okt 2026');
    expect(tanggal(null), '-');
    expect(tanggal('besok'), 'besok');
    expect(periode(10, 2026), 'Oktober 2026');
    expect(periode(13, 2026), '13/2026');
  });

  test('teks cadangan dan label dari map', () {
    expect(text(''), '-');
    expect(text('  '), '-');
    expect(text(0), '0');
    expect(label({'name': 'Matematika'}), 'Matematika');
    expect(label(null), '-');
  });
}
