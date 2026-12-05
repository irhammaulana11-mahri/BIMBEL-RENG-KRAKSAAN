import 'package:intl/intl.dart';

// Logika agenda jadwal, padanan bimbel-web/src/utils/agenda.js.

const agendaTabs = [('upcoming', 'Mendatang'), ('history', 'Riwayat'), ('month', 'Per bulan')];
const _agendaDays = 30;

String _iso(DateTime d) => DateFormat('yyyy-MM-dd').format(d);
// Lewat konstruktor agar pergantian jam musim tidak menggeser tanggal
DateTime _plus(DateTime d, int days) => DateTime(d.year, d.month, d.day + days);

(String, String) agendaRange(String tab, DateTime month, DateTime today) => switch (tab) {
      'upcoming' => (_iso(today), _iso(_plus(today, _agendaDays))),
      'history' => (_iso(_plus(today, -_agendaDays)), _iso(_plus(today, -1))),
      _ => (_iso(DateTime(month.year, month.month, 1)), _iso(DateTime(month.year, month.month + 1, 0))),
    };

/// Sesi per hari: Riwayat dari tanggal terbaru, selebihnya dari terlama; dalam sehari urut jam.
List<(String, List<Map>)> groupByDay(List sessions, String tab) {
  final sorted = [...sessions.cast<Map>()]
    ..sort((a, b) => '${a['session_date']} ${a['start_time']}'.compareTo('${b['session_date']} ${b['start_time']}'));
  final days = <String, List<Map>>{};
  for (final s in sorted) {
    days.putIfAbsent('${s['session_date']}', () => []).add(s);
  }
  final entries = [for (final e in days.entries) (e.key, e.value)];
  return tab == 'history' ? entries.reversed.toList() : entries;
}

String dayHeading(String date, DateTime today) {
  final relative = date == _iso(today)
      ? 'Hari ini'
      : date == _iso(_plus(today, 1))
          ? 'Besok'
          : date == _iso(_plus(today, -1))
              ? 'Kemarin'
              : null;
  final d = DateTime.tryParse(date);
  if (d == null) return date;
  final label = DateFormat(d.year == today.year ? 'EEEE, d MMM' : 'EEEE, d MMM yyyy', 'id_ID').format(d);
  return relative == null ? label : '$relative · $label';
}
