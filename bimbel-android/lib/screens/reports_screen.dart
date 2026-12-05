import 'package:flutter/material.dart';

import '../api/api_client.dart';
import '../utils/report.dart';
import '../widgets/common.dart';

/// Daftar rapor bulanan yang sudah diterbitkan (portal siswa & orang tua).
class ReportsScreen extends StatefulWidget {
  final String basePath;
  const ReportsScreen({super.key, required this.basePath});

  @override
  State<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends State<ReportsScreen> {
  String? _selectedPeriod;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: subPageAppBar(context, 'Rapor Perkembangan'),
      body: AsyncView<List>(
        load: () async => (await api.get(widget.basePath))['data'],
        builder: (context, reports, _) {
          final counts = <String, int>{};
          final labels = <String, String>{};
          for (final r in reports) {
            final rawPeriod = label(r['period']);
            final k = monthKeyFromIndoPeriod(rawPeriod);
            if (k != null) {
              counts[k] = (counts[k] ?? 0) + 1;
              labels[k] = rawPeriod;
            }
          }
          final periods = counts.keys.toList()..sort((a, b) => b.compareTo(a));
          final filtered = _selectedPeriod == null
              ? reports
              : reports.where((r) => monthKeyFromIndoPeriod(label(r['period'])) == _selectedPeriod).toList();
          return ListView(padding: const EdgeInsets.all(12), children: [
            if (reports.isNotEmpty)
              SectionTitle(
                'Daftar rapor',
                trailing: periods.isEmpty
                    ? null
                    : MonthFilterButton(
                        selected: _selectedPeriod,
                        totalCount: reports.length,
                        unitLabel: 'rapor',
                        accent: scheme.primary,
                        options: [
                          for (final p in periods) MonthOption(p, labels[p] ?? formatMonthKey(p), counts[p] ?? 0),
                        ],
                        onSelected: (v) => setState(() => _selectedPeriod = v),
                      ),
              ),
            if (filtered.isEmpty) const EmptyState('Belum ada rapor yang diterbitkan.', icon: Icons.description_outlined),
            for (final r in filtered)
              Card(
                child: ListTile(
                  leading: Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: scheme.primary.withValues(alpha: .10),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Icon(Icons.description_outlined, color: scheme.primary, size: 20),
                  ),
                  title: Text('${label(r['period'])} • ${label(r['class'])}', style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${label(r['student'])}\nKehadiran ${percentText(r['attendance_percentage'])}'),
                  isThreeLine: true,
                  trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                    if (r['exam_average'] != null) ScoreBadge(score: r['exam_average']),
                    const SizedBox(width: 4),
                    const Icon(Icons.chevron_right_rounded),
                  ]),
                  onTap: () => Navigator.push(
                      context, MaterialPageRoute(builder: (_) => _ReportDetailScreen('${widget.basePath}/${r['report_id']}'))),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

class _ReportDetailScreen extends StatelessWidget {
  final String path;
  const _ReportDetailScreen(this.path);

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: subPageAppBar(context, 'Detail Rapor'),
      body: AsyncView<Map>(
        load: () async => (await api.get(path))['data'],
        builder: (context, r, _) {
          final att = r['attendance'] ?? {};
          final exam = r['exam'] ?? {};
          final subjects = r['subjects'] as List? ?? [];
          final general = r['general_note'] is Map ? r['general_note']['note'] : r['general_note'];
          return ListView(padding: const EdgeInsets.all(12), children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(children: [
                  InfoRow('Siswa', label(r['student'])),
                  InfoRow('Kelas', label(r['class'])),
                  InfoRow('Periode', label(r['period'])),
                  InfoRow('Diterbitkan', r['published_at'] != null ? tanggal(r['published_at']) : '-'),
                ]),
              ),
            ),
            StatGrid([
              StatCard(
                  label: 'Kehadiran (${att['hadir'] ?? 0}/${att['held_sessions'] ?? 0})',
                  value: percentText(att['percentage']),
                  icon: Icons.fact_check_outlined,
                  color: Colors.green),
              StatCard(
                  label: '${exam['count'] ?? 0} ujian',
                  value: text(exam['average']),
                  icon: Icons.insights_outlined,
                  color: Colors.orange),
            ]),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
              child: Wrap(spacing: 8, runSpacing: 6, children: [
                _MiniAttChip('Izin', '${att['izin'] ?? 0}', Colors.orange),
                _MiniAttChip('Sakit', '${att['sakit'] ?? 0}', Colors.purple),
                _MiniAttChip('Alpa', '${att['alpa'] ?? 0}', Colors.red),
              ]),
            ),
            if (hasRecommendation(r['ai_recommendation']))
              ..._recommendation(r['ai_recommendation'] as Map, r['recommendation_from_ai'] != false),
            if (general != null && '$general'.isNotEmpty) ...[
              const SectionTitle('Catatan umum'),
              Card(child: Padding(padding: const EdgeInsets.all(14), child: Text('$general'))),
            ],
            const SectionTitle('Per mata pelajaran'),
            if (subjects.isEmpty) const EmptyState('Tidak ada data mata pelajaran.'),
            for (final s in subjects)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(text(s['subject_name']), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                    Text(text(s['tentor_name']), style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 13)),
                    const SizedBox(height: 6),
                    InfoRow('Kehadiran', '${s['hadir']}/${s['held_sessions']} (${percentText(s['attendance_percentage'])})'),
                    InfoRow('Rata-rata ujian', '${text(s['exam_average'])} (${s['exam_count']} ujian)'),
                    if (s['note'] != null) InfoRow('Catatan tentor', text(s['note'])),
                  ]),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

// Rekomendasi perkembangan (disusun AI, ditinjau bimbel) pada rapor terbit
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

class _MiniAttChip extends StatelessWidget {
  final String labelText;
  final String count;
  final Color color;
  const _MiniAttChip(this.labelText, this.count, this.color);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .10),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: .25)),
      ),
      child: Text('$labelText: $count', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: color)),
    );
  }
}
