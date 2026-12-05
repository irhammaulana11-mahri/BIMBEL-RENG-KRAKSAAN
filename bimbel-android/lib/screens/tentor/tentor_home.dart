import 'package:flutter/material.dart';

import '../../api/api_client.dart';
import '../../utils/dashboard.dart';
import '../../utils/exam.dart';
import '../../widgets/common.dart';
import '../../widgets/dashboard.dart';
import '../../widgets/file_opener.dart';
import '../../widgets/portal_shell.dart';
import '../student/student_exams.dart' show ExamResultView;
import 'tentor_workspace.dart';
import 'tentor_progress.dart';
import '../../widgets/requests.dart';

class TentorHome extends StatelessWidget {
  const TentorHome({super.key});

  @override
  Widget build(BuildContext context) {
    return PortalShell(
      portalName: 'Tentor',
      accentColor: const Color(0xFF465FFF),
      tabs: const [
        PortalTab('Beranda', Icons.home_outlined, _DashboardTab()),
        // Koreksi absensi dan sesi yang diselesaikan Admin dibuka dari jadwal
        PortalTab('Jadwal', Icons.calendar_month_outlined, _ScheduleTab(), links: ['/tentor/schedules', '/tentor/attendances']),
        PortalTab('Penilaian', Icons.rate_review_outlined, _GradingTab(), links: ['/tentor/evaluations']),
        PortalTab('Honor', Icons.payments_outlined, _HonorTab(), links: ['/tentor/honor']),
        PortalTab('Profil', Icons.person_outline, _ProfileTab()),
      ],
      pages: {'/tentor/progress': (_) => const TentorProgressScreen()},
    );
  }
}

// Pekerjaan pada "Perlu tindakan": satu sesi langsung dibuka, beberapa sesi dipilih dari daftarnya
const _sessionAlerts = {'stuck': 'Sesi', 'attendance': 'Absensi', 'material': 'Materi'};

Future<void> _openAction(BuildContext context, Map item, List alerts, VoidCallback reload) async {
  final type = _sessionAlerts[item['key']];
  if (type == null) {
    final page = item['key'] == 'notes'
        ? const TentorProgressScreen()
        : Scaffold(appBar: AppBar(title: const Text('Penilaian')), body: const _GradingTab());
    await Navigator.push(context, MaterialPageRoute(builder: (_) => page));
    return reload();
  }

  final matches = alerts.where((a) => a['type'] == type && a['session_id'] != null).toList();
  if (matches.length == 1) return _openWorkspace(context, matches.first['session_id'], reload);
  final id = await showModalBottomSheet<String>(
    context: context,
    builder: (ctx) => SafeArea(
      child: ListView(shrinkWrap: true, children: [
        for (final a in matches)
          ListTile(title: Text(text(a['message'])), onTap: () => Navigator.pop(ctx, '${a['session_id']}')),
      ]),
    ),
  );
  if (id != null && context.mounted) await _openWorkspace(context, id, reload);
}

String _waktu(dynamic value) {
  final parts = '${value ?? ''}'.split(' ');
  return parts.length < 2 ? tanggal(value, withDay: false) : '${tanggal(parts[0], withDay: false)} ${parts[1]}';
}

Future<void> _openWorkspace(BuildContext context, String id, VoidCallback reload) async {
  await Navigator.push(context, MaterialPageRoute(builder: (_) => TentorWorkspaceScreen(id)));
  reload();
}

class _DashboardTab extends StatelessWidget {
  const _DashboardTab();

  @override
  Widget build(BuildContext context) {
    return AsyncView<Map>(
      load: () async => (await api.get('/tentor/dashboard'))['data'],
      builder: (context, d, reload) {
        final sum = d['summary'] ?? {};
        final next = d['next_session'];
        final following = d['following_session'];
        final today = d['today_schedules'] as List? ?? [];
        final alerts = d['needs_attention'] as List? ?? [];
        final actions = d['attention_summary'] as List? ?? [];
        final recent = d['recent_activities'] as List? ?? [];
        int countOf(String key) => actions.where((a) => a['key'] == key).fold<int>(0, (n, a) => n + (a['count'] as num).toInt());
        return ListView(
          padding: const EdgeInsets.all(12),
          children: [
            HeroBanner(title: 'Dashboard Tentor', subtitle: 'Ringkasan mengajar ${text(d['tentor_name'])} hari ini.'),
            const SizedBox(height: 12),
            StatGrid([
              StatCard(label: 'Sesi hari ini', value: '${sum['total'] ?? 0}', icon: Icons.today),
              StatCard(label: 'Sesi minggu ini', value: '${sum['week_total'] ?? 0}', icon: Icons.date_range, color: Colors.indigo),
              StatCard(label: 'Essay menunggu', value: '${countOf('essays')}', icon: Icons.rate_review_outlined, color: Colors.purple),
              StatCard(label: 'Catatan rapor', value: '${countOf('notes')}', icon: Icons.edit_note, color: Colors.green),
            ]),
            HighlightCard(
              title: next?['status'] == 'IN_PROGRESS' ? 'Sesi sedang berlangsung' : 'Sesi berikutnya',
              icon: Icons.schedule,
              children: [
                if (next == null && following == null)
                  const Text('Belum ada sesi mengajar yang dijadwalkan.', style: TextStyle(color: HighlightCard.muted))
                else ...[
                  Text(
                    next != null ? '${next['start_time']}-${next['end_time']}' : sessionWhen(following as Map, DateTime.now()),
                    style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Color(0xFF34D399)),
                  ),
                  Text('${text((next ?? following)['subject_name'])} • ${text((next ?? following)['class_name'])}',
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  if (next == null) const Text('Hari ini tidak ada sesi lagi.', style: TextStyle(fontSize: 12, color: HighlightCard.muted)),
                ],
                if (next != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: FilledButton(
                      onPressed: () => _openWorkspace(context, next['id'], reload),
                      child: Text(next['status'] == 'IN_PROGRESS' ? 'Lanjutkan sesi' : 'Buka sesi'),
                    ),
                  ),
              ],
            ),
            ActionList(items: actions, onTap: (item) => _openAction(context, item, alerts, reload)),
            const SectionTitle('Jadwal hari ini'),
            if (today.isEmpty) const EmptyState('Tidak ada sesi hari ini.', icon: Icons.event_available),
            for (final s in today)
              SessionCard(
                s,
                showDate: false,
                onTap: () => _openWorkspace(context, s['id'], reload),
                footer: Text(
                  'Absensi ${s['attendance_filled'] ?? 0}/${s['students_count'] ?? 0} • ${s['activities_count'] ?? 0} aktivitas',
                  style: const TextStyle(fontSize: 13),
                ),
              ),
            if (recent.isNotEmpty) ...[
              const SectionTitle('Aktivitas terakhir'),
              Card(
                child: Column(
                  children: [for (final r in recent) ListTile(dense: true, title: Text(text(r['message'])), subtitle: Text(_waktu(r['at'])))],
                ),
              ),
            ],
          ],
        );
      },
    );
  }
}

class _ScheduleTab extends StatefulWidget {
  const _ScheduleTab();

  @override
  State<_ScheduleTab> createState() => _ScheduleTabState();
}

class _ScheduleTabState extends State<_ScheduleTab> {
  String _mode = 'minggu_ini';
  DateTime _month = DateTime.now();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 0),
          child: SegmentedButton<String>(
            showSelectedIcon: false,
            segments: const [
              ButtonSegment(value: 'hari_ini', label: Text('Hari ini', maxLines: 1, softWrap: false)),
              ButtonSegment(value: 'minggu_ini', label: Text('Minggu ini', maxLines: 1, softWrap: false)),
              ButtonSegment(value: 'bulanan', label: Text('Bulanan', maxLines: 1, softWrap: false)),
            ],
            selected: {_mode},
            onSelectionChanged: (v) => setState(() => _mode = v.first),
          ),
        ),
        if (_mode == 'bulanan')
          Row(
            children: [
              IconButton(
                onPressed: () => setState(() => _month = DateTime(_month.year, _month.month - 1)),
                icon: const Icon(Icons.chevron_left),
              ),
              Expanded(child: Text(periode(_month.month, _month.year), textAlign: TextAlign.center)),
              IconButton(
                onPressed: () => setState(() => _month = DateTime(_month.year, _month.month + 1)),
                icon: const Icon(Icons.chevron_right),
              ),
            ],
          ),
        Expanded(
          child: AsyncView<List>(
            key: ValueKey('$_mode${_month.year}-${_month.month}'),
            load: () async {
              final res = await api.get(
                '/tentor/schedules',
                query: {'filter_mode': _mode, if (_mode == 'bulanan') 'month': '${_month.year}-${_month.month.toString().padLeft(2, '0')}'},
              );
              final data = res['data'];
              return data is Map ? (data['data'] as List? ?? []) : (data as List? ?? []);
            },
            builder: (context, sessions, reload) => ListView(
              padding: const EdgeInsets.all(12),
              children: [
                const ScheduleLegend(),
                if (sessions.isEmpty) const EmptyState('Tidak ada sesi.', icon: Icons.event_busy),
                for (final s in sessions)
                  SessionCard(
                    {...s, 'location_name': s['location']},
                    onTap: () => _openWorkspace(context, s['id'], reload),
                    footer: Text(
                      'Pertemuan ${text(s['meeting_no'])} • ${s['total_students'] ?? 0} siswa',
                      style: const TextStyle(fontSize: 13),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/*
|--------------------------------------------------------------------------
| PENILAIAN UJIAN
|--------------------------------------------------------------------------
*/

class _GradingTab extends StatefulWidget {
  const _GradingTab();

  @override
  State<_GradingTab> createState() => _GradingTabState();
}

class _GradingTabState extends State<_GradingTab> {
  String _status = 'SUBMITTED';
  String? _selectedMonth;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
          child: SizedBox(
            width: double.infinity,
            child: SegmentedButton<String>(
              showSelectedIcon: false,
              style: SegmentedButton.styleFrom(
                visualDensity: VisualDensity.compact,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
              ),
              segments: const [
                ButtonSegment(value: 'SUBMITTED', label: Text('Perlu dinilai', maxLines: 1, softWrap: false)),
                ButtonSegment(value: 'GRADED', label: Text('Dinilai', maxLines: 1, softWrap: false)),
                ButtonSegment(value: 'BELUM', label: Text('Belum', maxLines: 1, softWrap: false)),
              ],
              selected: {_status},
              onSelectionChanged: (v) => setState(() {
                _status = v.first;
                _selectedMonth = null;
              }),
            ),
          ),
        ),
        if (_status == 'BELUM')
          const Expanded(child: _NotSubmittedView())
        else
          Expanded(
            child: AsyncView<Map>(
              key: ValueKey(_status),
              load: () async => await api.get('/tentor/exam-results', query: {'status': _status}),
              builder: (context, res, reload) {
                final results = res['data'] as List? ?? [];
                final sum = res['summary'] as Map? ?? {};
                final counts = <String, int>{};
                for (final r in results) {
                  final k = monthKeyFrom(r['submitted_at']);
                  if (k != null) counts[k] = (counts[k] ?? 0) + 1;
                }
                final months = counts.keys.toList()..sort((a, b) => b.compareTo(a));
                final activeMonth = _selectedMonth;
                final filtered = activeMonth == null
                    ? results
                    : results.where((r) => monthKeyFrom(r['submitted_at']) == activeMonth).toList();
                return ListView(
                  padding: const EdgeInsets.all(12),
                  children: [
                    StatGrid([
                      StatCard(label: 'Perlu dinilai', value: '${sum['pending'] ?? 0}', icon: Icons.edit_note, color: Colors.orange),
                      StatCard(label: 'Sudah dinilai', value: '${sum['graded'] ?? 0}', icon: Icons.task_alt, color: Colors.green),
                      StatCard(
                        label: 'Rata-rata nilai',
                        value: '${sum['average'] ?? '-'}',
                        icon: Icons.emoji_events_outlined,
                        color: Colors.indigo,
                      ),
                      StatCard(label: 'Siswa', value: '${sum['students'] ?? 0}', icon: Icons.people_outline, color: Colors.blue),
                    ]),
                    const SectionTitle('Daftar jawaban'),
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Row(
                        children: [
                          if (months.isNotEmpty)
                            MonthFilterButton(
                              selected: activeMonth,
                              totalCount: results.length,
                              unitLabel: 'jawaban',
                              options: [
                                for (final m in months) MonthOption(m, formatMonthKey(m), counts[m] ?? 0),
                              ],
                              onSelected: (v) => setState(() => _selectedMonth = v),
                            ),
                          const Spacer(),
                          OutlinedButton.icon(
                            onPressed: results.isEmpty
                                ? null
                                : () => openPrivateFile(context, '/tentor/exam-results/export?status=$_status', 'Rekap Evaluasi'),
                            icon: const Icon(Icons.picture_as_pdf_outlined, size: 16),
                            label: const Text('Export PDF', style: TextStyle(fontSize: 12)),
                          ),
                        ],
                      ),
                    ),
                    if (filtered.isEmpty) const EmptyState('Tidak ada jawaban ujian.', icon: Icons.rate_review_outlined),
                    for (final r in filtered)
                      Card(
                        child: ListTile(
                          title: Text(text(r['student_name'])),
                          subtitle: Text('${text(r['exam_title'])}\n${text(r['class_name'])} • ${tanggal(r['submitted_at'])}'),
                          isThreeLine: true,
                          trailing: r['status'] == 'GRADED'
                              ? ScoreBadge(score: r['score'], total: r['total_score'])
                              : StatusChip(r['status']),
                          onTap: () async {
                            await Navigator.push(context, MaterialPageRoute(builder: (_) => _GradeScreen(r['id'])));
                            reload();
                          },
                        ),
                      ),
                  ],
                );
              },
            ),
          ),
      ],
    );
  }
}

/// Siswa yang belum mengumpulkan ujian, per ujian (ujian 30 hari terakhir).
class _NotSubmittedView extends StatelessWidget {
  const _NotSubmittedView();

  @override
  Widget build(BuildContext context) {
    return AsyncView<List>(
      load: () async => (await api.get('/tentor/exam-results/not-submitted'))['data'],
      builder: (context, exams, _) => ListView(padding: const EdgeInsets.all(12), children: [
        if (exams.isEmpty) const EmptyState('Semua peserta sudah mengumpulkan.', icon: Icons.task_alt),
        for (final e in exams) ...[
          SectionTitle('${text(e['exam_title'])} • ${(e['students'] as List).length} belum'),
          if (e['closes_at'] != null) Text('Ditutup ${waktuUjian(e['closes_at'])}', style: const TextStyle(fontSize: 12)),
          Card(
            child: Column(children: [
              for (final s in e['students'] as List)
                ListTile(
                  dense: true,
                  title: Text(text(s['student_name'])),
                  subtitle: Text(text(s['class_name'])),
                  trailing: Text(s['status'] == 'IN_PROGRESS' ? 'Sedang mengerjakan' : 'Belum mulai'),
                ),
            ]),
          ),
        ],
      ]),
    );
  }
}

class _GradeScreen extends StatefulWidget {
  final String resultId;
  const _GradeScreen(this.resultId);

  @override
  State<_GradeScreen> createState() => _GradeScreenState();
}

class _GradeScreenState extends State<_GradeScreen> {
  final _scores = <String, TextEditingController>{};
  final _feedbacks = <String, TextEditingController>{};
  final _overall = TextEditingController();
  bool _saving = false;
  bool _initialized = false;

  bool _gradable(Map a) => a['answer_id'] != null && a['question_type'] == 'ESSAY';

  Future<void> _save(List answers) async {
    setState(() => _saving = true);
    try {
      final essays = answers.where((a) => _gradable(a)).toList();
      final grades = buildGrades(
        essays,
        {for (final a in essays) '${a['answer_id']}': _scores[a['answer_id']]!.text},
        {for (final a in essays) '${a['answer_id']}': _feedbacks[a['answer_id']]!.text},
      );
      final res = await api.put('/tentor/exam-results/${widget.resultId}/grade', {
        'grades': grades,
        'feedback': _overall.text.trim().isEmpty ? null : _overall.text.trim(),
      });
      if (!mounted) return;
      showSnack(context, text(res['message'], 'Nilai disimpan.'));
      Navigator.pop(context);
    } catch (e) {
      if (mounted) showSnack(context, '$e', error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Penilaian Ujian')),
      body: AsyncView<Map>(
        load: () async => (await api.get('/tentor/exam-results/${widget.resultId}'))['data'],
        builder: (context, r, _) {
          final answers = r['answers'] as List? ?? [];
          if (!_initialized) {
            _initialized = true;
            _overall.text = r['feedback'] ?? '';
            for (final a in answers.where((a) => _gradable(a))) {
              _scores[a['answer_id']] = TextEditingController(text: a['needs_grading'] == true ? '' : '${a['score'] ?? ''}');
              _feedbacks[a['answer_id']] = TextEditingController(text: a['teacher_feedback'] ?? '');
            }
          }
          return Column(
            children: [
              Expanded(
                child: ExamResultView(
                  r,
                  header: [
                    Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: TextField(
                        controller: _overall,
                        maxLines: 2,
                        decoration: const InputDecoration(labelText: 'Catatan umum untuk siswa (opsional)'),
                      ),
                    ),
                  ],
                  answerFooter: (a) => !_gradable(a)
                      ? const SizedBox()
                      : Padding(
                          padding: const EdgeInsets.only(top: 8),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              SizedBox(
                                width: 110,
                                child: TextField(
                                  controller: _scores[a['answer_id']],
                                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                                  decoration: InputDecoration(labelText: 'Nilai', suffixText: '/${a['max_score']}', isDense: true),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: TextField(
                                  controller: _feedbacks[a['answer_id']],
                                  decoration: const InputDecoration(labelText: 'Catatan', isDense: true),
                                ),
                              ),
                            ],
                          ),
                        ),
                ),
              ),
              SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: FilledButton(
                    style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                    onPressed: _saving ? null : () => _save(answers),
                    child: const Text('Simpan nilai'),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/*
|--------------------------------------------------------------------------
| HONOR & PROFIL
|--------------------------------------------------------------------------
*/

class _HonorTab extends StatefulWidget {
  const _HonorTab();

  @override
  State<_HonorTab> createState() => _HonorTabState();
}

class _HonorTabState extends State<_HonorTab> {
  String? _selectedPeriod;

  @override
  Widget build(BuildContext context) {
    return AsyncView<Map>(
      load: () async => (await api.get('/tentor/honor'))['data'],
      builder: (context, d, reload) {
        final est = d['estimate'] ?? {};
        final totals = d['totals'] ?? {};
        final history = d['history'] as List? ?? [];
        final periodCounts = <String, int>{};
        final periodLabels = <String, String>{};
        for (final h in history) {
          final rawLabel = text(h['period_label'], '');
          final k = monthKeyFromIndoPeriod(rawLabel);
          if (k != null) {
            periodCounts[k] = (periodCounts[k] ?? 0) + 1;
            periodLabels[k] = rawLabel;
          }
        }
        final periods = periodCounts.keys.toList()..sort((a, b) => b.compareTo(a));
        final activePeriod = _selectedPeriod;
        final filtered = activePeriod == null
            ? history
            : history.where((h) => monthKeyFromIndoPeriod(h['period_label']) == activePeriod).toList();
        return ListView(
          padding: const EdgeInsets.all(12),
          children: [
            StatGrid([
              StatCard(label: 'Total pendapatan', value: rupiah(totals['received']), icon: Icons.savings_outlined, color: Colors.green),
              StatCard(
                label: 'Pendapatan ${totals['year'] ?? ''}',
                value: rupiah(totals['received_year']),
                icon: Icons.account_balance_wallet_outlined,
                color: Colors.blue,
              ),
              StatCard(label: 'Menunggu transfer', value: rupiah(totals['awaiting']), icon: Icons.hourglass_bottom, color: Colors.orange),
              StatCard(
                label: 'Estimasi (${est['total_sessions'] ?? 0} sesi)',
                value: rupiah(est['total_amount']),
                icon: Icons.trending_up,
                color: Colors.purple,
              ),
            ]),
            SectionTitle(
              'Riwayat honor',
              trailing: periods.isEmpty
                  ? null
                  : MonthFilterButton(
                      selected: activePeriod,
                      totalCount: history.length,
                      unitLabel: 'periode',
                      options: [
                        for (final p in periods) MonthOption(p, periodLabels[p] ?? p, periodCounts[p] ?? 0),
                      ],
                      onSelected: (v) => setState(() => _selectedPeriod = v),
                    ),
            ),
            if (filtered.isEmpty) const EmptyState('Belum ada riwayat honor.', icon: Icons.payments_outlined),
            for (final h in filtered)
              Card(
                child: ExpansionTile(
                  title: Text(text(h['period_label']), style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${h['total_sessions']} sesi • ${text(h['payroll_no'])}'),
                  trailing: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(rupiah(h['total_amount']), style: const TextStyle(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 4),
                      if (h['transfer'] == null)
                        StatusChip(h['payroll_status'])
                      else
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
                          decoration: BoxDecoration(
                            color: (h['transfer']['receipt_status'] == null ? Colors.orange : Colors.green).withValues(alpha: .12),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: (h['transfer']['receipt_status'] == null ? Colors.orange : Colors.green).withValues(alpha: .28),
                            ),
                          ),
                          child: Text(
                            h['transfer']['receipt_status'] == null ? 'Perlu konfirmasi' : 'Diterima',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: h['transfer']['receipt_status'] == null ? Colors.orange : Colors.green,
                            ),
                          ),
                        ),
                    ],
                  ),
                  children: [
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: FilledButton.tonalIcon(
                          onPressed: () =>
                              openPrivateFile(context, '/tentor/honor/${h['payroll_id']}/slip', 'Slip Honor ${text(h['payroll_no'])}'),
                          icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                          label: const Text('Unduh slip PDF'),
                        ),
                      ),
                    ),
                    if (h['transfer'] != null) _TransferReceipt(honor: h, reload: reload),
                    for (final s in h['sessions'] as List? ?? [])
                      ListTile(
                        dense: true,
                        title: Text('${text(s['subject_name'])} • ${text(s['class_name'])}'),
                        subtitle: Text('${tanggal(s['session_date'])} ${text(s['start_time'])}-${text(s['end_time'])}'),
                        trailing: Text(rupiah(s['subtotal'])),
                      ),
                  ],
                ),
              ),
          ],
        );
      },
    );
  }
}

/// Transfer honor + konfirmasi penerimaan oleh tentor (verifikasi atas transfer yang dicatat admin).
class _TransferReceipt extends StatefulWidget {
  final Map honor;
  final Future<void> Function() reload;
  const _TransferReceipt({required this.honor, required this.reload});

  @override
  State<_TransferReceipt> createState() => _TransferReceiptState();
}

class _TransferReceiptState extends State<_TransferReceipt> {
  bool _sending = false;

  Future<void> _send(String status, [String note = '']) async {
    setState(() => _sending = true);
    try {
      final res = await api.post('/tentor/honor/${widget.honor['payroll_id']}/receipt', {'status': status, 'note': note});
      if (mounted) showSnack(context, text(res['message'], 'Terkirim.'));
      await widget.reload();
    } on ApiException catch (e) {
      if (mounted) showSnack(context, e.message, error: true);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _dispute() async {
    final controller = TextEditingController();
    final note = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Laporkan masalah transfer'),
        content: TextField(
          controller: controller,
          autofocus: true,
          maxLines: 3,
          decoration: const InputDecoration(hintText: 'Mis. belum masuk rekening atau nominal berbeda'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Batal')),
          FilledButton(onPressed: () => Navigator.pop(ctx, controller.text.trim()), child: const Text('Kirim')),
        ],
      ),
    );
    if (note == null) return;
    if (note.length < 5) {
      if (mounted) showSnack(context, 'Jelaskan kendalanya minimal 5 karakter.', error: true);
      return;
    }
    await _send('DISPUTED', note);
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.honor['transfer'] as Map;
    final status = t['receipt_status'];
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.account_balance),
            title: Text('Transfer ${tanggal(t['transfer_date'], withDay: false)}'),
            subtitle: Text('Ref. ${text(t['reference_no'])}'
                '${status == 'RECEIVED' ? '\nSudah Anda konfirmasi diterima' : ''}'
                '${status == 'DISPUTED' ? '\nDilaporkan bermasalah: ${text(t['receipt_note'])}' : ''}'),
            trailing: t['has_proof'] == true
                ? IconButton(
                    tooltip: 'Bukti transfer',
                    icon: const Icon(Icons.attach_file),
                    onPressed: () =>
                        openPrivateFile(context, '/tentor/honor/${widget.honor['payroll_id']}/transfer-proof', 'Bukti Transfer'),
                  )
                : null,
          ),
          if (status != 'RECEIVED') ...[
            const Text('Mohon konfirmasi apakah honor ini sudah masuk ke rekening Anda.', style: TextStyle(fontSize: 12)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              children: [
                FilledButton.icon(
                  onPressed: _sending ? null : () => _send('RECEIVED'),
                  icon: const Icon(Icons.check_circle_outline, size: 18),
                  label: const Text('Sudah diterima'),
                ),
                OutlinedButton.icon(
                  onPressed: _sending ? null : _dispute,
                  icon: const Icon(Icons.report_problem_outlined, size: 18),
                  label: const Text('Laporkan masalah'),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _ProfileTab extends StatelessWidget {
  const _ProfileTab();

  @override
  Widget build(BuildContext context) {
    return AsyncView<Map>(
      load: () async => (await api.get('/tentor/profile'))['data'],
      builder: (context, p, _) {
        final subjects = p['subjects'] as List? ?? [];
        final classes = p['classes'] as List? ?? [];
        final stats = p['statistics'] as Map? ?? {};
        return ListView(
          padding: const EdgeInsets.all(12),
          children: [
            ProfileHeaderCard(
              name: text(p['name']),
              subtitle: text(p['email']),
              badge: p['specialization'] != null ? '${p['specialization']} • Tentor' : 'Tentor',
              accent: const Color(0xFF465FFF),
            ),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    InfoRow('No. HP', text(p['phone'])),
                    InfoRow('Spesialisasi', text(p['specialization'])),
                    InfoRow('Pendidikan', text(p['education'])),
                    InfoRow('Bergabung', tanggal(p['joining_date'], withDay: false)),
                  ],
                ),
              ),
            ),
            StatGrid([
              StatCard(label: 'Kelas diampu', value: '${stats['classes'] ?? 0}', icon: Icons.school_outlined, color: Colors.indigo),
              StatCard(label: 'Siswa', value: '${stats['students'] ?? 0}', icon: Icons.people_outline, color: Colors.blue),
              StatCard(label: 'Sesi selesai', value: '${stats['sessions_done'] ?? 0}', icon: Icons.task_alt, color: Colors.green),
              StatCard(
                label: 'Jam mengajar',
                value: '${stats['teaching_hours'] ?? 0} jam',
                icon: Icons.timer_outlined,
                color: Colors.orange,
              ),
            ]),
            if (subjects.isNotEmpty) ...[
              const SectionTitle('Mata pelajaran'),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final s in subjects) Chip(label: Text([s['name'], s['level']].where((e) => e != null).join(' • '))),
                ],
              ),
            ],
            if (classes.isNotEmpty) ...[
              const SectionTitle('Kelas yang diajar'),
              for (final c in classes)
                Card(
                  child: ListTile(title: Text(text(c['name'])), trailing: Text('${c['students_count'] ?? 0} siswa')),
                ),
            ],
            const SectionTitle('Layanan & Akademik'),
            Card(
              child: Column(children: [
                ProfileMenuTile(
                  icon: Icons.trending_up,
                  title: 'Perkembangan Nilai',
                  subtitle: 'Catatan perkembangan siswa untuk rapor',
                  accent: const Color(0xFF465FFF),
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TentorProgressScreen())),
                ),
                const Divider(height: 1),
                ProfileMenuTile(
                  icon: Icons.assignment_outlined,
                  title: 'Pengajuan saya',
                  subtitle: 'Pindah jadwal & lokasi les sementara',
                  accent: const Color(0xFF465FFF),
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MyRequestsScreen('/tentor'))),
                ),
              ]),
            ),
            const SectionTitle('Keamanan Akun'),
            Card(
              child: ProfileMenuTile(
                icon: Icons.lock_outline,
                title: 'Ganti password',
                subtitle: 'Perbarui kata sandi akun Anda',
                accent: const Color(0xFF465FFF),
                onTap: () => showChangePassword(context, (body) => api.put('/tentor/password', body)),
              ),
            ),
          ],
        );
      },
    );
  }
}
