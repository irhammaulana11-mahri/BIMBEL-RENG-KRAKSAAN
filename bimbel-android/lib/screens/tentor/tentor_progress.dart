import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../api/api_client.dart';
import '../../widgets/common.dart';
import '../../utils/report.dart';

/// Catatan perkembangan siswa per kelas-mapel yang diajar (bahan rekap bulanan dan rapor semester), sama dengan versi web.
class TentorProgressScreen extends StatefulWidget {
  const TentorProgressScreen({super.key});

  @override
  State<TentorProgressScreen> createState() => _TentorProgressScreenState();
}

class _TentorProgressScreenState extends State<TentorProgressScreen> {
  DateTime _month = DateTime(DateTime.now().year, DateTime.now().month);
  final _key = GlobalKey<AsyncViewState>();
  // Draft per "class_id|subject_id" -> student_id -> controller
  final _drafts = <String, Map<String, TextEditingController>>{};
  String? _saving;
  List _groups = [];

  String get _period => DateFormat('yyyy-MM').format(_month);

  @override
  void dispose() {
    for (final g in _drafts.values) {
      for (final c in g.values) {
        c.dispose();
      }
    }
    super.dispose();
  }

  bool get _dirty => _groups
      .any((g) => _changed('${g['class_id']}|${g['subject_id']}', g['students'] as List? ?? []).isNotEmpty);

  Future<bool> _confirmDiscard() async =>
      await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Catatan belum disimpan'),
          content: const Text('Catatan yang belum disimpan akan hilang. Lanjutkan?'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Batal')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Buang')),
          ],
        ),
      ) ==
      true;

  Future<void> _shiftMonth(int delta) async {
    if (_dirty && !await _confirmDiscard()) return;
    if (!mounted) return;
    setState(() {
      _groups = [];
      _month = DateTime(_month.year, _month.month + delta);
      _drafts.clear();
    });
    // Muat ulang setelah rebuild agar AsyncView memakai periode baru
    WidgetsBinding.instance.addPostFrameCallback((_) => _key.currentState?.reload());
  }

  TextEditingController _controller(String group, Map s) => _drafts
      .putIfAbsent(group, () => {})
      .putIfAbsent('${s['student_id']}', () => TextEditingController(text: text(s['note'], '')));

  List<Map> _changed(String group, List students) => [
        for (final s in students)
          if (s['locked'] != true && _controller(group, s).text.trim() != text(s['note'], '').trim()) s,
      ];

  Future<void> _save(String group, Map g) async {
    final changed = _changed(group, g['students'] as List? ?? []);
    if (changed.isEmpty) return;
    setState(() => _saving = group);
    try {
      final res = await api.put('/tentor/progress-notes', {
        'period': _period,
        'class_id': g['class_id'],
        'subject_id': g['subject_id'],
        'notes': [
          for (final s in changed) {'student_id': s['student_id'], 'note': _controller(group, s).text.trim()},
        ],
      });
      if (!mounted) return;
      showSnack(context, text(res['message'], 'Catatan disimpan.'));
      _drafts.remove(group);
      await _key.currentState?.reload();
    } catch (e) {
      if (mounted) showSnack(context, '$e', error: true);
    } finally {
      if (mounted) setState(() => _saving = null);
    }
  }

  String _score(dynamic v) => v == null ? '-' : (v is num ? v.toStringAsFixed(1) : '$v');

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return PopScope(
      canPop: !_dirty,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final navigator = Navigator.of(context);
        if (await _confirmDiscard() && mounted) navigator.pop();
      },
      child: Scaffold(
        appBar: subPageAppBar(context, 'Perkembangan Nilai'),
        body: Column(children: [
          Card(
            margin: const EdgeInsets.fromLTRB(12, 10, 12, 4),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
              child: Row(children: [
                IconButton(onPressed: () => _shiftMonth(-1), icon: const Icon(Icons.chevron_left_rounded)),
                Expanded(
                  child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                    Icon(Icons.calendar_month_outlined, size: 16, color: scheme.primary),
                    const SizedBox(width: 6),
                    Text(DateFormat('MMMM yyyy', 'id_ID').format(_month),
                        textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5)),
                  ]),
                ),
                IconButton(onPressed: () => _shiftMonth(1), icon: const Icon(Icons.chevron_right_rounded)),
              ]),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Text(
              'Catatan langsung terlihat orang tua dan siswa di rekap bulanan, dan dirangkum di rapor semester.',
              style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
            ),
          ),
          Expanded(
            child: AsyncView<List>(
              key: _key,
              load: () async => _groups = (await api.get('/tentor/progress-notes', query: {'period': _period}))['data'],
              builder: (context, groups, _) => ListView(padding: const EdgeInsets.all(12), children: [
                if (groups.isEmpty) const EmptyState('Tidak ada kelas atau mapel yang Anda ajar pada periode ini.'),
                for (final g in groups) _groupCard(g),
              ]),
            ),
          ),
        ]),
      ),
    );
  }

  Widget _groupCard(Map g) {
    final group = '${g['class_id']}|${g['subject_id']}';
    final students = g['students'] as List? ?? [];
    final filled = g['notes_filled'] ?? 0;
    final complete = students.isNotEmpty && filled >= students.length;
    final changed = _changed(group, students).length;

    return Card(
      child: ExpansionTile(
        shape: const Border(),
        collapsedShape: const Border(),
        initiallyExpanded: true,
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: const Color(0xFF465FFF).withValues(alpha: .10),
            borderRadius: BorderRadius.circular(10),
          ),
          child: const Icon(Icons.menu_book_outlined, color: Color(0xFF465FFF), size: 20),
        ),
        title: Text(text(g['subject_name']), style: const TextStyle(fontWeight: FontWeight.w600)),
        subtitle: Text('${text(g['class_name'])} • ${students.length} siswa'),
        trailing: Container(
          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3.5),
          decoration: BoxDecoration(
            color: (complete ? Colors.green : Colors.orange).withValues(alpha: .12),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: (complete ? Colors.green : Colors.orange).withValues(alpha: .28)),
          ),
          child: Text(
            complete ? '$filled/${students.length} lengkap' : '$filled/${students.length} terisi',
            style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: complete ? Colors.green : Colors.orange),
          ),
        ),
        childrenPadding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        children: [
          if (students.isEmpty)
            Text('Belum ada siswa di kelas ini.', style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant)),
          for (var i = 0; i < students.length; i++) ...[
            if (i > 0) Divider(height: 20, color: Theme.of(context).colorScheme.outlineVariant.withValues(alpha: .5)),
            Builder(builder: (context) {
              final s = students[i];
              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Expanded(child: Text(text(s['student_name']), style: const TextStyle(fontWeight: FontWeight.w700))),
                    if (s['locked'] == true) const Chip(label: Text('Rapor terbit'), avatar: Icon(Icons.lock, size: 14)),
                  ]),
                  const SizedBox(height: 2),
                  Text('Hadir ${s['hadir'] ?? 0}/${recordedSessions(s as Map)} • Nilai ${_score(s['exam_average'])} (${s['exam_count'] ?? 0} ujian)',
                      style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant)),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _controller(group, s),
                    enabled: s['locked'] != true,
                    maxLines: 3,
                    minLines: 2,
                    maxLength: 2000,
                    onChanged: (_) => setState(() {}),
                    decoration: InputDecoration(
                      labelText: 'Catatan perkembangan',
                      hintText: 'Contoh: Sudah paham konsep pecahan, perlu latihan soal cerita.',
                      hintStyle: TextStyle(
                        fontSize: 13,
                        color: Theme.of(context).colorScheme.onSurfaceVariant.withValues(alpha: .6),
                      ),
                    ),
                  ),
                  if (s['note_by'] != null)
                    Text('Ditulis oleh ${s['note_by']}', style: TextStyle(fontSize: 11, color: Theme.of(context).colorScheme.onSurfaceVariant)),
                ]),
              );
            }),
          ],
          if (students.isNotEmpty)
            FilledButton.icon(
              style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(44)),
              onPressed: changed == 0 || _saving == group ? null : () => _save(group, g),
              icon: Icon(changed == 0 && filled > 0 ? Icons.check_circle_outline : Icons.save_outlined),
              label: Text(
                _saving == group
                    ? 'Menyimpan...'
                    : changed > 0
                        ? 'Simpan $changed catatan'
                        : filled > 0
                            ? 'Tersimpan'
                            : 'Simpan catatan',
              ),
            ),
        ],
      ),
    );
  }
}
