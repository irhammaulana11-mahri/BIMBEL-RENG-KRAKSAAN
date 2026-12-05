import 'package:flutter/material.dart';

import '../../api/api_client.dart';
import '../../widgets/common.dart';
import '../../widgets/location.dart';
import '../../widgets/portal_shell.dart';
import '../reports_screen.dart';
import 'parent_billing.dart';
import 'parent_registration.dart';
import '../../widgets/requests.dart';

class ParentHome extends StatelessWidget {
  const ParentHome({super.key});

  @override
  Widget build(BuildContext context) {
    return PortalShell(portalName: 'Orang Tua', accentColor: Color(0xFF047857), tabs: const [
      PortalTab('Beranda', Icons.home_outlined, _DashboardTab()),
      PortalTab('Jadwal', Icons.calendar_month_outlined, _ScheduleTab(), links: ['/parent/schedule']),
      PortalTab('Tagihan', Icons.receipt_long_outlined, ParentBillingTab(), links: ['/parent/billing']),
      PortalTab('Nilai', Icons.grade_outlined, _GradesTab(), links: ['/parent/exam']),
      PortalTab('Profil', Icons.person_outline, _ProfileTab()),
    ], pages: {
      '/parent/grades': (_) => const ReportsScreen(basePath: '/parent/progress-reports', initialTab: 'semester'),
    });
  }
}

String _childNames(Map s) =>
    (s['children'] as List? ?? []).map((c) => c['name']).where((n) => n != null).join(', ');

class _DashboardTab extends StatelessWidget {
  const _DashboardTab();

  @override
  Widget build(BuildContext context) {
    return AsyncView<Map>(
      load: () async => (await api.get('/parent/dashboard'))['data'],
      builder: (context, d, _) {
        final sum = d['summary'] ?? {};
        final today = d['today_sessions'] as List? ?? [];
        final upcoming = d['upcoming_sessions'] as List? ?? [];
        final invoices = d['open_invoices'] as List? ?? [];
        final results = d['recent_results'] as List? ?? [];
        return ListView(padding: const EdgeInsets.all(12), children: [
          HeroBanner(title: 'Halo, ${text(d['parent']?['name'])}', subtitle: 'Pantau jadwal, nilai & tagihan anak.', colors: const [Color(0xFF047857), Color(0xFF0D9488)]),
          const SizedBox(height: 12),
          StatGrid([
            StatCard(label: 'Anak terdaftar', value: '${sum['children_count'] ?? 0}', icon: Icons.family_restroom),
            StatCard(
                label: 'Hadir ${text(sum['attendance_period'], '')}'.trim(),
                value: '${sum['attendance_percentage'] ?? 0}%',
                icon: Icons.fact_check_outlined,
                color: Colors.green),
            StatCard(
                label: 'Tagihan (${sum['open_invoices_count'] ?? 0})',
                value: rupiah(sum['outstanding']),
                icon: Icons.account_balance_wallet_outlined,
                color: Colors.red),
            StatCard(
                label: 'Pengajuan',
                value: '${sum['pending_requests'] ?? 0}',
                icon: Icons.pending_actions_outlined,
                color: Colors.orange),
          ]),
          const SectionTitle('Jadwal hari ini'),
          if (today.isEmpty) const EmptyState('Tidak ada sesi hari ini.', icon: Icons.event_available),
          for (final s in today)
            SessionCard(s, showDate: false, footer: Text('Anak: ${_childNames(s)}', style: const TextStyle(fontSize: 13))),
          const SectionTitle('7 hari ke depan'),
          if (upcoming.isEmpty) const EmptyState('Belum ada jadwal mendatang.'),
          for (final s in upcoming)
            SessionCard(s, footer: Text('Anak: ${_childNames(s)}', style: const TextStyle(fontSize: 13))),
          if (invoices.isNotEmpty) ...[
            const SectionTitle('Tagihan belum lunas'),
            for (final i in invoices)
              Card(
                child: ListTile(
                  title: Text('${text(i['student_name'])} • ${periode(i['period_month'], i['period_year'])}'),
                  subtitle: Text('Jatuh tempo ${tanggal(i['due_date'], withDay: false)}'
                      '${i['is_overdue'] == true ? ' (lewat)' : ''}'),
                  trailing: Text(rupiah(i['remaining_amount']), style: const TextStyle(fontWeight: FontWeight.bold)),
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => InvoiceDetailScreen(i['id']))),
                ),
              ),
          ],
          if (results.isNotEmpty) ...[
            const SectionTitle('Hasil ujian terbaru'),
            for (final r in results) _ResultCard(r),
          ],
        ]);
      },
    );
  }
}

/*
|--------------------------------------------------------------------------
| JADWAL & PINDAH JADWAL
|--------------------------------------------------------------------------
*/

class _ScheduleTab extends StatefulWidget {
  const _ScheduleTab();

  @override
  State<_ScheduleTab> createState() => _ScheduleTabState();
}

class _ScheduleTabState extends State<_ScheduleTab> {
  DateTime _from = startOfWeek(DateTime.now());
  String? _studentId;
  List _children = [];

  @override
  Widget build(BuildContext context) {
    return Column(children: [
      WeekNavigator(from: _from, onChanged: (d) => setState(() => _from = d)),
      if (_children.length > 1)
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Row(children: [
            for (final c in [{'id': null, 'name': 'Semua anak'}, ..._children])
              Padding(
                padding: const EdgeInsets.only(right: 6),
                child: ChoiceChip(
                  label: Text(text(c['name'])),
                  selected: _studentId == c['id'],
                  onSelected: (_) => setState(() => _studentId = c['id']),
                ),
              ),
          ]),
        ),
      Expanded(
        child: AsyncView<List>(
          key: ValueKey('$_from$_studentId'),
          load: () async {
            final res = await api.get('/parent/schedules', query: {
              'from': ymd(_from),
              'to': ymd(_from.add(const Duration(days: 6))),
              'student_id': _studentId,
            });
            final children = res['children'] as List? ?? [];
            if (children.length != _children.length) {
              WidgetsBinding.instance.addPostFrameCallback((_) {
                if (mounted) setState(() => _children = children);
              });
            }
            return res['data'];
          },
          builder: (context, sessions, reload) => ListView(padding: const EdgeInsets.symmetric(horizontal: 12), children: [
            const ScheduleLegend(),
            if (sessions.isEmpty) const EmptyState('Tidak ada sesi pada minggu ini.', icon: Icons.event_busy),
            for (final s in sessions)
              SessionCard(s,
                  footer: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const SizedBox(height: 8),
                    for (final c in s['children'] as List? ?? [])
                      Row(children: [
                        Expanded(child: Text(text(c['name']), style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600))),
                        StatusChip(c['attendance_status'] ?? 'BELUM', prefix: 'Absen: '),
                      ]),
                    if (s['note'] != null) Text('Catatan: ${s['note']}', style: const TextStyle(fontSize: 13)),
                    if (s['my_request'] != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Row(children: [
                          Expanded(
                            child: Text(
                              'Pindah ke ${tanggal(s['my_request']['proposed_date'], withDay: false)} '
                              '${text(s['my_request']['proposed_start_time'])}',
                              style: const TextStyle(fontSize: 13),
                            ),
                          ),
                          StatusChip(s['my_request']['status']),
                        ]),
                      ),
                    if (s['can_request'] == true)
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton.icon(
                          icon: const Icon(Icons.edit_calendar, size: 18),
                          label: const Text('Ajukan pindah jadwal'),
                          onPressed: () async {
                            if (await _requestReschedule(context, s) == true) reload();
                          },
                        ),
                      ),
                    if (s['my_location_request'] != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Row(children: [
                          Expanded(
                            child: Text('Lokasi sementara: ${text(s['my_location_request']['location_name'])}'
                                '${s['my_location_request']['review_note'] != null ? ' • ${s['my_location_request']['review_note']}' : ''}',
                                style: const TextStyle(fontSize: 13)),
                          ),
                          StatusChip(s['my_location_request']['status']),
                        ]),
                      ),
                    if (s['my_location_request']?['status'] == 'PENDING')
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton(
                          style: TextButton.styleFrom(foregroundColor: Colors.red),
                          onPressed: () async {
                            try {
                              final res = await api.patch('/parent/location-requests/${s['my_location_request']['id']}/cancel');
                              if (context.mounted) showSnack(context, text(res['message'], 'Pengajuan dibatalkan.'));
                              reload();
                            } catch (e) {
                              if (context.mounted) showSnack(context, '$e', error: true);
                            }
                          },
                          child: const Text('Batalkan pengajuan lokasi'),
                        ),
                      ),
                    if (s['can_request_location'] == true)
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton.icon(
                          icon: const Icon(Icons.edit_location_alt_outlined, size: 18),
                          label: const Text('Ajukan lokasi les sementara'),
                          onPressed: () async {
                            final children = s['children'] as List? ?? [];
                            final ok = await showLocationRequestDialog(
                                context,
                                s,
                                (body) async => (await api.post('/parent/sessions/${s['id']}/location-requests', {
                                      ...body,
                                      if (children.isNotEmpty) 'student_id': children.first['id'],
                                    }))['message']);
                            if (ok == true) reload();
                          },
                        ),
                      ),
                  ])),
          ]),
        ),
      ),
    ]);
  }
}

Future<bool?> _requestReschedule(BuildContext context, Map session) {
  final children = session['children'] as List? ?? [];
  String? studentId = children.length == 1 ? children.first['id'] : null;
  DateTime? date;
  TimeOfDay? time;
  final reason = TextEditingController();
  var sending = false;

  return showDialog<bool>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) => AlertDialog(
        title: const Text('Ajukan Pindah Jadwal'),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${text(session['subject_name'])} • ${tanggal(session['session_date'])} ${text(session['start_time'])}'),
            if (children.length > 1)
              DropdownButtonFormField<String>(
                initialValue: studentId,
                decoration: const InputDecoration(labelText: 'Untuk anak'),
                items: [for (final c in children) DropdownMenuItem(value: '${c['id']}', child: Text(text(c['name'])))],
                onChanged: (v) => setState(() => studentId = v),
              ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.event),
              title: Text(date == null ? 'Pilih tanggal baru' : tanggal(ymd(date!))),
              onTap: () async {
                final now = DateTime.now();
                final d = await showDatePicker(
                    context: ctx, firstDate: now, lastDate: now.add(const Duration(days: 90)), initialDate: now);
                if (d != null) setState(() => date = d);
              },
            ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.schedule),
              title: Text(time == null ? 'Pilih jam mulai' : time!.format(ctx)),
              onTap: () async {
                final t = await showTimePicker(context: ctx, initialTime: const TimeOfDay(hour: 15, minute: 0));
                if (t != null) setState(() => time = t);
              },
            ),
            TextField(controller: reason, maxLines: 3, decoration: const InputDecoration(labelText: 'Alasan')),
          ]),
        ),
        actions: [
          TextButton(onPressed: sending ? null : () => Navigator.pop(ctx), child: const Text('Batal')),
          FilledButton(
            onPressed: sending
                ? null
                : () async {
                    if (date == null || time == null) return showSnack(ctx, 'Tanggal dan jam wajib dipilih.', error: true);
                    setState(() => sending = true);
                    try {
                      final res = await api.post('/parent/sessions/${session['id']}/reschedule-requests', {
                        'student_id': studentId,
                        'proposed_date': ymd(date!),
                        'proposed_start_time':
                            '${time!.hour.toString().padLeft(2, '0')}:${time!.minute.toString().padLeft(2, '0')}',
                        'reason': reason.text.trim(),
                      });
                      if (ctx.mounted) Navigator.pop(ctx, true);
                      if (context.mounted) showSnack(context, text(res['message'], 'Pengajuan terkirim.'));
                    } catch (e) {
                      if (ctx.mounted) showSnack(ctx, '$e', error: true);
                      setState(() => sending = false);
                    }
                  },
            child: const Text('Kirim'),
          ),
        ],
      ),
    ),
  );
}

/*
|--------------------------------------------------------------------------
| NILAI UJIAN
|--------------------------------------------------------------------------
*/

class _ResultCard extends StatelessWidget {
  final Map r;
  const _ResultCard(this.r);

  @override
  Widget build(BuildContext context) {
    final submitted = r['submitted_at'] != null ? tanggal(r['submitted_at']) : '-';
    return Card(
      child: ExpansionTile(
        title: Text(text(r['exam_title']), style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Text('${text(r['student_name'])} • ${text(r['subject_name'])}\n$submitted'),
        trailing: r['score'] != null
            ? ScoreBadge(score: r['score'], total: r['total_score'])
            : StatusChip(r['status']),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
        children: [
          InfoRow('Nilai', r['score'] != null ? '${r['score']} / ${r['total_score']}' : 'Menunggu penilaian'),
          if (r['total_correct'] != null)
            InfoRow('Jawaban', 'Benar ${r['total_correct']} • Salah ${r['total_wrong']} • Kosong ${r['total_unanswered']}'),
          if (r['class_name'] != null) InfoRow('Kelas', text(r['class_name'])),
          if (r['duration_minutes'] != null) InfoRow('Durasi', '${r['duration_minutes']} menit'),
          if (r['feedback'] != null) InfoRow('Catatan tentor', text(r['feedback'])),
        ],
      ),
    );
  }
}

class _GradesTab extends StatefulWidget {
  const _GradesTab();

  @override
  State<_GradesTab> createState() => _GradesTabState();
}

class _GradesTabState extends State<_GradesTab> {
  String? _selectedMonth;

  @override
  Widget build(BuildContext context) {
    return AsyncView<List>(
      load: () async => (await api.get('/parent/exam-results'))['data'],
      builder: (context, results, _) {
        final counts = <String, int>{};
        for (final r in results) {
          final k = monthKeyFrom(r['submitted_at']);
          if (k != null) counts[k] = (counts[k] ?? 0) + 1;
        }
        final months = counts.keys.toList()..sort((a, b) => b.compareTo(a));
        final filtered = _selectedMonth == null
            ? results
            : results.where((r) => monthKeyFrom(r['submitted_at']) == _selectedMonth).toList();
        final gradedScores = filtered
            .map((r) => num.tryParse('${r['score']}'))
            .whereType<num>()
            .toList();
        final avg = gradedScores.isEmpty
            ? '-'
            : (gradedScores.reduce((a, b) => a + b) / gradedScores.length).toStringAsFixed(1);
        return ListView(padding: const EdgeInsets.all(12), children: [
          if (results.isNotEmpty) ...[
            StatGrid([
              StatCard(label: 'Total ujian', value: '${filtered.length}', icon: Icons.assignment_turned_in_outlined, color: const Color(0xFF047857)),
              StatCard(label: 'Rata-rata nilai', value: avg, icon: Icons.emoji_events_outlined, color: const Color(0xFF465FFF)),
            ]),
            SectionTitle(
              'Daftar hasil ujian',
              trailing: months.isEmpty
                  ? null
                  : MonthFilterButton(
                      selected: _selectedMonth,
                      totalCount: results.length,
                      unitLabel: 'ujian',
                      accent: const Color(0xFF047857),
                      options: [
                        for (final m in months) MonthOption(m, formatMonthKey(m), counts[m] ?? 0),
                      ],
                      onSelected: (v) => setState(() => _selectedMonth = v),
                    ),
            ),
          ],
          if (filtered.isEmpty) const EmptyState('Belum ada hasil ujian.', icon: Icons.grade_outlined),
          for (final r in filtered) _ResultCard(r),
        ]);
      },
    );
  }
}

/*
|--------------------------------------------------------------------------
| PROFIL
|--------------------------------------------------------------------------
*/

class _ProfileTab extends StatelessWidget {
  const _ProfileTab();

  @override
  Widget build(BuildContext context) {
    return AsyncView<Map>(
      load: () async => (await api.get('/parent/profile'))['data'],
      builder: (context, p, _) {
        final children = p['children'] as List? ?? [];
        return ListView(padding: const EdgeInsets.all(12), children: [
          ProfileHeaderCard(
            name: text(p['full_name']),
            subtitle: text(p['email']),
            badge: 'Orang Tua / Wali',
            accent: const Color(0xFF047857),
          ),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(children: [
                InfoRow('No. HP', text(p['phone'])),
                InfoRow('Hubungan', text(p['relationship'])),
                InfoRow('Pekerjaan', text(p['occupation'])),
                InfoRow('Alamat', text(p['address'])),
              ]),
            ),
          ),
          const SectionTitle('Anak'),
          if (children.isEmpty) const EmptyState('Belum ada anak terdaftar.'),
          for (final c in children)
            Card(
              child: ListTile(
                title: Text(text(c['name'])),
                subtitle: Text([
                  'NIS ${text(c['nis'])} • ${text(c['school_name'])}',
                  ...(c['classes'] as List? ?? []).map((k) => '${k['name']} (${text(k['package_name'])})'),
                ].join('\n')),
                isThreeLine: true,
              ),
            ),
          const SectionTitle('Layanan & Akademik'),
          Card(
            child: Column(children: [
              ProfileMenuTile(
                icon: Icons.description_outlined,
                title: 'Rapor perkembangan anak',
                subtitle: 'Rekap bulanan & rapor semester',
                accent: const Color(0xFF047857),
                onTap: () => Navigator.push(
                    context, MaterialPageRoute(builder: (_) => const ReportsScreen(basePath: '/parent/progress-reports'))),
              ),
              const Divider(height: 1),
              ProfileMenuTile(
                icon: Icons.person_add_alt,
                title: 'Daftarkan anak baru',
                subtitle: 'Disetujui Admin, akun login anak dikirim ke notifikasi',
                accent: const Color(0xFF047857),
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ParentRegistrationScreen())),
              ),
              const Divider(height: 1),
              ProfileMenuTile(
                icon: Icons.assignment_outlined,
                title: 'Pengajuan saya',
                subtitle: 'Pindah jadwal & lokasi les sementara',
                accent: const Color(0xFF047857),
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const MyRequestsScreen('/parent'))),
              ),
            ]),
          ),
          const SectionTitle('Keamanan Akun'),
          Card(
            child: ProfileMenuTile(
              icon: Icons.lock_outline,
              title: 'Ganti password',
              subtitle: 'Perbarui kata sandi akun Anda',
              accent: const Color(0xFF047857),
              onTap: () => showChangePassword(context, (body) => api.put('/parent/password', body)),
            ),
          ),
        ]);
      },
    );
  }
}
