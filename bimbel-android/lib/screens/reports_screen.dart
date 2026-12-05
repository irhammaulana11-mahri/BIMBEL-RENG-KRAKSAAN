import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../api/api_client.dart';
import '../utils/report.dart';
import '../widgets/common.dart';
import '../widgets/recap.dart';

const _tabs = {'recap': 'Rekap Bulanan', 'semester': 'Rapor Semester', 'archive': 'Arsip'};

/// Perkembangan untuk siswa & orang tua: rekap bulanan, rapor semester terbit, dan arsip rapor lama.
class ReportsScreen extends StatefulWidget {
  final String basePath;

  /// 'semester' saat dibuka dari notifikasi "Rapor sudah terbit".
  final String initialTab;
  const ReportsScreen({super.key, required this.basePath, this.initialTab = 'recap'});

  @override
  State<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends State<ReportsScreen> {
  late String _tab = widget.initialTab;
  DateTime _month = DateTime(DateTime.now().year, DateTime.now().month);
  bool _hasArchive = false;
  // Anak dan kelas yang sedang dilihat pada rekap
  String? _studentId;
  String? _classId;

  String get _period => DateFormat('yyyy-MM').format(_month);
  String get _monthLabel => DateFormat('MMMM yyyy', 'id_ID').format(_month);
  bool get _isCurrent => _period == DateFormat('yyyy-MM').format(DateTime.now());

  @override
  void initState() {
    super.initState();
    _checkArchive();
  }

  // Tab Arsip hanya muncul bila memang ada rapor bulanan lama
  Future<void> _checkArchive() async {
    try {
      final rows = (await api.get('${widget.basePath}/archive'))['data'] as List? ?? [];
      if (mounted && rows.isNotEmpty) setState(() => _hasArchive = true);
    } catch (_) {
      // Arsip hanya pelengkap; galat jaringan sudah ditampilkan oleh daftar utama
    }
  }

  void _shiftMonth(int delta) => setState(() => _month = DateTime(_month.year, _month.month + delta));

  void _open(Widget screen) => Navigator.push(context, MaterialPageRoute(builder: (_) => screen));

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: subPageAppBar(context, 'Rapor Perkembangan'),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
          child: Wrap(spacing: 8, children: [
            for (final t in _tabs.entries)
              if (t.key != 'archive' || _hasArchive)
                ChoiceChip(label: Text(t.value), selected: _tab == t.key, onSelected: (_) => setState(() => _tab = t.key)),
          ]),
        ),
        if (_tab == 'recap') _monthSwitcher(context),
        Expanded(
          child: AsyncView<List>(
            key: ValueKey('$_tab-$_period'),
            load: () async => _tab == 'recap'
                ? (await api.get('${widget.basePath}/recap', query: {'period': _period}))['data']
                : (await api.get('${widget.basePath}/$_tab'))['data'],
            builder: (context, rows, _) => _tab == 'recap'
                ? RecapBody(
                    basePath: widget.basePath,
                    month: _month,
                    rows: rows,
                    studentId: _studentId,
                    classId: _classId,
                    onChoose: (student, klass) => setState(() {
                      _studentId = student;
                      _classId = klass;
                    }),
                    onMonth: (month) => setState(() => _month = month),
                  )
                : ListView(padding: const EdgeInsets.all(12), children: [
                    if (rows.isEmpty) const EmptyState('Belum ada rapor yang diterbitkan.', icon: Icons.description_outlined),
                    for (final r in rows) _reportCard(r),
                  ]),
          ),
        ),
      ]),
    );
  }

  Widget _monthSwitcher(BuildContext context) => Card(
        margin: const EdgeInsets.fromLTRB(12, 8, 12, 0),
        child: Column(children: [
          Row(children: [
            IconButton(tooltip: 'Bulan sebelumnya', onPressed: () => _shiftMonth(-1), icon: const Icon(Icons.chevron_left_rounded)),
            Expanded(child: Text(_monthLabel, textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w700))),
            IconButton(
              tooltip: 'Bulan berikutnya',
              onPressed: _isCurrent ? null : () => _shiftMonth(1),
              icon: const Icon(Icons.chevron_right_rounded),
            ),
          ]),
          if (_isCurrent)
            const Padding(
              padding: EdgeInsets.only(bottom: 8),
              child: Text('Sementara: bulan masih berjalan', style: TextStyle(fontSize: 12, color: Colors.orange)),
            ),
        ]),
      );

  Widget _reportCard(Map r) => _SummaryCard(
        title: '${label(r['period'])} • ${label(r['class'])}',
        subtitle: '${label(r['student'])}\nKehadiran ${percentText(r['attendance_percentage'])}',
        score: r['exam_average'],
        onTap: () => _open(_ReportDetailScreen('${widget.basePath}/${r['report_id']}')),
      );
}

class _SummaryCard extends StatelessWidget {
  final String title;
  final String subtitle;
  final dynamic score;
  final VoidCallback onTap;
  const _SummaryCard({required this.title, required this.subtitle, required this.score, required this.onTap});

  @override
  Widget build(BuildContext context) => Card(
        child: ListTile(
          leading: Icon(Icons.description_outlined, color: Theme.of(context).colorScheme.primary),
          title: Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
          subtitle: Text(subtitle),
          trailing: Row(mainAxisSize: MainAxisSize.min, children: [
            if (score != null) ScoreBadge(score: score),
            const SizedBox(width: 4),
            const Icon(Icons.chevron_right_rounded),
          ]),
          onTap: onTap,
        ),
      );
}

class _ReportDetailScreen extends StatelessWidget {
  final String path;
  const _ReportDetailScreen(this.path);

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: subPageAppBar(context, 'Detail Rapor'),
      body: AsyncView<Map>(
        load: () async => (await api.get(path))['data'],
        builder: (context, r, _) {
          final months = r['months'] as List? ?? [];
          final general = r['general_note'] is Map ? r['general_note']['note'] : r['general_note'];
          return ListView(padding: const EdgeInsets.all(12), children: [
            if (r['published_at'] != null) Text('Diterbitkan ${tanggal(r['published_at'], withDay: false)}'),
            const SizedBox(height: 8),
            ..._summary(r),
            if (months.isNotEmpty) ...[
              const SectionTitle('Per bulan'),
              Card(
                child: Column(children: [
                  for (final m in months)
                    ListTile(
                      dense: true,
                      title: Text(text(m['label'])),
                      trailing: Text('Hadir ${percentText(m['attendance_percentage'])} • Nilai ${text(m['exam_average'])}'),
                    ),
                ]),
              ),
            ],
            const SectionTitle('Per mata pelajaran'),
            ..._subjects(context, r),
            ...examCards(r),
            if (hasRecommendation(r['recommendation']))
              ..._recommendation(r['recommendation'] as Map, r['recommendation_from_ai'] == true),
            if (general != null && '$general'.isNotEmpty) ...[
              const SectionTitle('Catatan bimbel'),
              Card(child: Padding(padding: const EdgeInsets.all(14), child: Text('$general'))),
            ],
          ]);
        },
      ),
    );
  }
}

/// Dua angka utama dan rincian ketidakhadiran.
List<Widget> _summary(Map r) {
  final att = r['attendance'] as Map? ?? {};
  final exam = r['exam'] as Map? ?? {};
  return [
    StatGrid([
      StatCard(
          label: 'Kehadiran (${att['hadir'] ?? 0}/${recordedSessions(att)})',
          value: percentText(att['percentage']),
          icon: Icons.fact_check_outlined,
          color: Colors.green),
      StatCard(label: '${exam['count'] ?? 0} ujian', value: text(exam['average']), icon: Icons.insights_outlined, color: Colors.orange),
    ]),
    Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
      child: Text('Izin ${att['izin'] ?? 0} • Sakit ${att['sakit'] ?? 0} • Alpa ${att['alpa'] ?? 0}'
          '${(att['not_recorded'] ?? 0) > 0 ? ' • Belum dicatat ${att['not_recorded']}' : ''}'),
    ),
  ];
}

List<Widget> _subjects(BuildContext context, Map r) {
  final subjects = r['subjects'] as List? ?? [];
  final muted = TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant, fontSize: 13);
  if (subjects.isEmpty) return const [EmptyState('Tidak ada data mata pelajaran.')];

  return [
    for (final s in subjects)
      Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(text(s['subject_name']), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
            Text(text(s['tentor_name'], 'Tentor belum ditentukan'), style: muted),
            Text('Hadir ${s['hadir'] ?? 0}/${recordedSessions(s as Map)} • Nilai ${text(s['exam_average'])}'),
            for (final m in s['meetings'] as List? ?? [])
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  '${tanggal(m['date'], withDay: false)} • ${meetingActivities(m)} • ${attendanceLabels[m['attendance_status']] ?? 'Belum diisi'}',
                  style: const TextStyle(fontSize: 13),
                ),
              ),
            const SizedBox(height: 6),
            if (subjectNotes(s).isEmpty) Text('Belum ada catatan tentor.', style: muted),
            for (final note in subjectNotes(s)) Text(note),
          ]),
        ),
      ),
  ];
}

// Rekomendasi perkembangan pada rapor terbit; arsip lama bisa berasal dari AI
List<Widget> _recommendation(Map r, bool fromAi) {
  const sections = [
    ('strengths', 'Kekuatan Ananda', Icons.star_outline),
    ('growth_areas', 'Area untuk dikembangkan', Icons.spa_outlined),
    ('learning_recommendations', 'Rekomendasi belajar', Icons.menu_book_outlined),
    ('parent_tips', 'Saran pendampingan di rumah', Icons.home_outlined),
  ];
  return [
    const SectionTitle('Rekomendasi perkembangan'),
    Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if ('${r['summary'] ?? ''}'.isNotEmpty) Text('${r['summary']}'),
          for (final s in sections)
            if ((r[s.$1] as List? ?? []).isNotEmpty) ...[
              const SizedBox(height: 10),
              Row(children: [Icon(s.$3, size: 16), const SizedBox(width: 6), Text(s.$2, style: const TextStyle(fontWeight: FontWeight.bold))]),
              for (final item in r[s.$1] as List) Padding(padding: const EdgeInsets.only(left: 22, top: 2), child: Text('• $item')),
            ],
          if ('${r['developmental_note'] ?? ''}'.isNotEmpty) ...[
            const SizedBox(height: 10),
            const Text('Catatan tumbuh kembang', style: TextStyle(fontWeight: FontWeight.bold)),
            Text('${r['developmental_note']}'),
          ],
          const SizedBox(height: 8),
          Text(recommendationDisclaimer(fromAi), style: const TextStyle(fontSize: 11, color: Colors.grey)),
        ]),
      ),
    ),
  ];
}
