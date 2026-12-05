import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../api/api_client.dart';
import '../utils/progress.dart';
import '../utils/report.dart';
import 'common.dart';
import 'trend_chart.dart';

const attendanceLabels = {'HADIR': 'Hadir', 'IZIN': 'Izin', 'SAKIT': 'Sakit', 'ALPA': 'Alpa'};

String meetingActivities(Map meeting) {
  final titles = [for (final a in meeting['activities'] as List? ?? []) '${a['title']}'];
  return titles.isEmpty ? 'Materi belum dicatat' : titles.join(', ');
}

List<Widget> examCards(Map r) {
  final exams = r['exams'] as List? ?? [];
  final pending = r['pending_exams'] ?? 0;
  return [
    const SectionTitle('Nilai ujian & quiz'),
    if (pending is num && pending > 0) Text('$pending essay menunggu penilaian.', style: const TextStyle(color: Colors.orange)),
    if (exams.isEmpty) const EmptyState('Belum ada ujian yang selesai dinilai.'),
    for (final e in exams)
      Card(
        child: ListTile(
          title: Text(text(e['title'])),
          subtitle: Text('${text(e['subject_name'])} • ${tanggal(e['date'], withDay: false)} • skor ${text(e['raw_score'])}/${text(e['total_score'])}'),
          trailing: e['score'] == null ? null : ScoreBadge(score: e['score']),
        ),
      ),
  ];
}

/// Rekap satu bulan langsung di layar: pilihan anak/kelas, tren enam bulan, mapel, dan nilai.
class RecapBody extends StatelessWidget {
  final String basePath;
  final DateTime month;
  final List rows;
  final String? studentId;
  final String? classId;
  final void Function(String? studentId, String? classId) onChoose;
  final ValueChanged<DateTime> onMonth;

  const RecapBody({
    super.key,
    required this.basePath,
    required this.month,
    required this.rows,
    required this.studentId,
    required this.classId,
    required this.onChoose,
    required this.onMonth,
  });

  @override
  Widget build(BuildContext context) {
    final row = pickRecapRow(rows, studentId, classId);
    if (row == null) {
      return ListView(padding: const EdgeInsets.all(12), children: [
        EmptyState('Belum ada data belajar pada ${DateFormat('MMMM yyyy', 'id_ID').format(month)}.',
            icon: Icons.description_outlined),
      ]);
    }

    final isParent = basePath.startsWith('/parent');
    final student = '${row['student_id']}';
    final klass = '${row['class_id']}';
    final period = DateFormat('yyyy-MM').format(month);
    final end = DateFormat('yyyy-MM').format(trendEndMonth(month, DateTime(DateTime.now().year, DateTime.now().month)));
    // Siswa tidak mengirim student_id (rekap dirinya sendiri)
    final target = {'class_id': klass, if (isParent) 'student_id': student};
    final children = isParent ? studentChoices(rows) : const <String, String>{};
    final classes = classChoices(rows, student);

    return AsyncView<List>(
      key: ValueKey('$student|$klass|$period'),
      load: () => Future.wait([
        api.get('$basePath/recap/detail', query: {'period': period, ...target}),
        api.get('$basePath/recap/trend', query: {'period': end, ...target}),
      ]),
      builder: (context, results, _) {
        final recap = results[0]['data'] as Map;
        final months = results[1]['data'] as List? ?? [];
        // Pilihan yang sedang tampil dikunci, agar pindah bulan tidak melompat ke kelas atau anak lain
        void select(DateTime to) {
          onChoose(student, klass);
          onMonth(to);
        }

        return ListView(padding: const EdgeInsets.all(12), children: [
          if (children.length > 1) _chips(children, student, (id) => onChoose(id, null)),
          if (classes.length > 1) _chips(classes, klass, (id) => onChoose(student, id)),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
            child: Text(isParent ? '${text(row['student_name'])} • ${text(row['class_name'])}' : text(row['class_name']),
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          ),
          _attendanceCard(context, recap, months, select),
          _scoreCard(context, recap, months, select),
          const SectionTitle('Mata pelajaran'),
          ..._subjectCards(context, recap),
          ...examCards(recap),
        ]);
      },
    );
  }

  Widget _chips(Map<String, String> items, String active, ValueChanged<String> onPick) => Wrap(spacing: 8, children: [
        for (final item in items.entries)
          ChoiceChip(label: Text(item.value), selected: item.key == active, onSelected: (_) => onPick(item.key)),
      ]);

  Widget _card(BuildContext context, String title, String value, Widget? extra, Widget chart, String note) => Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(title, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Theme.of(context).colorScheme.onSurfaceVariant)),
            Wrap(spacing: 10, crossAxisAlignment: WrapCrossAlignment.center, children: [
              Text(value, style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
              ?extra,
            ]),
            const SizedBox(height: 6),
            chart,
            const SizedBox(height: 8),
            Text(note, style: const TextStyle(fontSize: 12)),
          ]),
        ),
      );

  Widget _attendanceCard(BuildContext context, Map recap, List months, ValueChanged<DateTime> select) {
    final att = recap['attendance'] as Map? ?? {};
    int count(String key) => (att[key] ?? 0) as int;
    return _card(
      context,
      'Kehadiran',
      percentText(att['percentage']),
      null,
      TrendChart(months: months, field: 'attendance_percentage', suffix: '%', selected: month, onSelect: select),
      [
        'Hadir ${count('hadir')} dari ${recordedSessions(att)} sesi',
        if (count('not_recorded') > 0) '${count('not_recorded')} belum dicatat',
        if (count('izin') > 0) 'Izin ${count('izin')}',
        if (count('sakit') > 0) 'Sakit ${count('sakit')}',
        if (count('alpa') > 0) 'Alpa ${count('alpa')}',
      ].join(' • '),
    );
  }

  Widget _scoreCard(BuildContext context, Map recap, List months, ValueChanged<DateTime> select) {
    final exam = recap['exam'] as Map? ?? {};
    final change = scoreChange(exam['average'], exam['previous_average']);
    return _card(
      context,
      'Rata-rata nilai ujian',
      text(exam['average']),
      change == null
          ? null
          : Text(
              change == 0 ? 'Sama dengan bulan lalu' : '${change > 0 ? 'Naik' : 'Turun'} ${change.abs()} dari bulan lalu',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: change > 0 ? Colors.green : change < 0 ? Colors.red : null,
              ),
            ),
      TrendChart(months: months, field: 'exam_average', selected: month, onSelect: select),
      '${exam['count'] ?? 0} ujian dinilai',
    );
  }

  List<Widget> _subjectCards(BuildContext context, Map recap) {
    final subjects = recap['subjects'] as List? ?? [];
    final muted = TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant, fontSize: 13);
    if (subjects.isEmpty) return const [EmptyState('Belum ada sesi, ujian, atau catatan pada bulan ini.')];

    return [
      for (final s in subjects.cast<Map>())
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(text(s['subject_name']), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                    Text(text(s['tentor_name'], 'Tentor belum ditentukan'), style: muted),
                  ]),
                ),
                if (s['exam_average'] != null) ScoreBadge(score: s['exam_average']),
              ]),
              const SizedBox(height: 8),
              Row(children: [
                Expanded(
                  child: LinearProgressIndicator(
                    value: recordedSessions(s) == 0 ? 0 : ((s['hadir'] ?? 0) as num) / recordedSessions(s),
                    minHeight: 8,
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                const SizedBox(width: 8),
                Text('Hadir ${s['hadir'] ?? 0}/${recordedSessions(s)}', style: muted),
              ]),
              const SizedBox(height: 8),
              if (subjectNotes(s).isEmpty) Text('Belum ada catatan tentor.', style: muted),
              for (final note in subjectNotes(s)) Text(note),
              if ((s['meetings'] as List? ?? []).isNotEmpty)
                ExpansionTile(
                  tilePadding: EdgeInsets.zero,
                  shape: const Border(),
                  collapsedShape: const Border(),
                  expandedCrossAxisAlignment: CrossAxisAlignment.start,
                  title: Text('${(s['meetings'] as List).length} pertemuan', style: const TextStyle(fontSize: 13)),
                  children: [
                    for (final m in (s['meetings'] as List).cast<Map>())
                      Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Text(
                          '${tanggal(m['date'], withDay: false)} • ${meetingActivities(m)} • ${attendanceLabels[m['attendance_status']] ?? 'Belum diisi'}',
                          style: const TextStyle(fontSize: 13),
                        ),
                      ),
                  ],
                ),
            ]),
          ),
        ),
    ];
  }
}
