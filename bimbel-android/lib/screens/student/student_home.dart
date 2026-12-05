import 'package:flutter/material.dart';

import '../../api/api_client.dart';
import '../../widgets/common.dart';
import '../../utils/exam.dart';
import '../../widgets/dashboard.dart';
import '../../widgets/portal_shell.dart';
import '../reports_screen.dart';
import 'student_exams.dart';
import 'student_learning.dart';
import '../../utils/report.dart';

class StudentHome extends StatelessWidget {
  const StudentHome({super.key});

  @override
  Widget build(BuildContext context) {
    return PortalShell(portalName: 'Siswa', accentColor: Color(0xFF6D28D9), tabs: const [
      PortalTab('Beranda', Icons.home_outlined, _DashboardTab()),
      PortalTab('Jadwal', Icons.calendar_month_outlined, _ScheduleTab(), links: ['/student/learning']),
      PortalTab('Ujian', Icons.assignment_outlined, StudentExamsTab(), links: ['/student/exams']),
      PortalTab('Materi', Icons.menu_book_outlined, StudentMaterialsTab()),
      PortalTab('Profil', Icons.person_outline, _ProfileTab()),
    ], pages: {
      '/student/reports': (_) => const ReportsScreen(basePath: '/student/progress-reports', initialTab: 'semester'),
    });
  }
}

void _openSession(BuildContext context, Map s) =>
    Navigator.push(context, MaterialPageRoute(builder: (_) => StudentSessionDetailScreen(s['id'])));

class _DashboardTab extends StatelessWidget {
  const _DashboardTab();

  static String _score(dynamic value) {
    final n = num.tryParse('$value');
    return n == null ? '-' : '${n == n.roundToDouble() ? n.toInt() : n}';
  }

  @override
  Widget build(BuildContext context) {
    return AsyncView<Map>(
      load: () async {
        final res = await Future.wait([api.get('/student/dashboard'), api.get('/student/exams')]);
        return {'dash': res[0]['data'], 'exams': res[1]['data']};
      },
      builder: (context, loaded, reload) {
        final d = loaded['dash'] as Map;
        final exams = loaded['exams'] as Map? ?? {};
        final att = d['attendance'] ?? {};
        final today = d['today_sessions'] as List? ?? [];
        final upcoming = d['upcoming_sessions'] as List? ?? [];
        final materials = d['recent_materials'] as List? ?? [];
        final classes = d['classes'] as List? ?? [];
        final available = exams['available'] as List? ?? [];
        final scheduled = exams['upcoming'] as List? ?? [];
        final history = exams['history'] as List? ?? [];
        final graded = history.where((r) => r['status'] == 'GRADED').toList();
        final waiting = history.where((r) => r['status'] == 'SUBMITTED').length;
        return ListView(padding: const EdgeInsets.all(12), children: [
          HeroBanner(
            title: 'Dashboard Siswa',
            subtitle: 'Ringkasan belajar ${text(d['student']?['name'])} periode ${text(att['period'])}.'
                '${classes.isEmpty ? '' : ' Kelas: ${classes.map((c) => c['name']).join(', ')}'}',
          ),
          const SizedBox(height: 12),
          StatGrid([
            StatCard(label: 'Kehadiran', value: percentText(att['percentage']), icon: Icons.fact_check_outlined, color: Colors.green),
            StatCard(label: 'Ujian dikerjakan', value: '${history.length}', icon: Icons.assignment_turned_in_outlined),
            StatCard(label: 'Rata-rata nilai', value: averagePercent(history), icon: Icons.emoji_events_outlined, color: Colors.indigo),
            StatCard(label: 'Menunggu nilai', value: '$waiting', icon: Icons.hourglass_empty, color: Colors.orange),
          ]),
          HighlightCard(
            title: 'Ujian',
            icon: Icons.assignment_outlined,
            figures: [
              (label: 'Sedang dibuka', value: '${available.length}', color: available.isEmpty ? null : const Color(0xFF34D399)),
              (label: 'Akan datang', value: '${scheduled.length}', color: scheduled.isEmpty ? null : const Color(0xFFFCD34D)),
              (label: 'Menunggu nilai', value: '$waiting', color: null),
            ],
            children: [
              const SizedBox(height: 8),
              for (final e in available)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(text(e['title']), style: const TextStyle(fontWeight: FontWeight.w700)),
                        Text(
                          '${text(e['subject_name'])} • ${e['duration']} menit'
                          '${e['closes_at'] != null ? ' • tutup ${waktuUjian(e['closes_at'])}' : ''}',
                          style: const TextStyle(fontSize: 12, color: HighlightCard.muted),
                        ),
                      ]),
                    ),
                    FilledButton(
                      onPressed: () async {
                        await startExam(context, examId: e['exam_id'], sessionActivityId: e['session_activity_id']);
                        reload();
                      },
                      child: Text(e['result_id'] != null ? 'Lanjutkan' : 'Kerjakan'),
                    ),
                  ]),
                ),
              for (final e in scheduled.take(3))
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(text(e['title']), style: const TextStyle(fontWeight: FontWeight.w700)),
                    Text('${text(e['subject_name'])} • dibuka ${waktuUjian(e['opens_at'])}',
                        style: const TextStyle(fontSize: 12, color: HighlightCard.muted)),
                  ]),
                ),
              if (available.isEmpty && scheduled.isEmpty)
                const Text('Tidak ada ujian yang dibuka atau dijadwalkan.', style: TextStyle(color: HighlightCard.muted)),
            ],
          ),
          if (graded.isNotEmpty) ...[
            const SectionTitle('Hasil terbaru'),
            Card(
              child: Column(children: [
                for (final r in graded.take(5))
                  ListTile(
                    title: Text(text(r['exam_title']), style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text(text(r['subject_name'])),
                    trailing: Text('${_score(r['score'])}/${r['total_score']}',
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                  ),
              ]),
            ),
          ],
          const SectionTitle('Jadwal hari ini'),
          if (today.isEmpty) const EmptyState('Tidak ada sesi hari ini.', icon: Icons.event_available),
          for (final s in today) SessionCard(s, showDate: false, onTap: () => _openSession(context, s)),
          const SectionTitle('7 hari ke depan'),
          if (upcoming.isEmpty) const EmptyState('Belum ada jadwal mendatang.'),
          for (final s in upcoming) SessionCard(s, onTap: () => _openSession(context, s)),
          if (materials.isNotEmpty) ...[
            const SectionTitle('Materi terakhir dibahas'),
            Card(child: Column(children: [for (final m in materials) MaterialTile(m)])),
          ],
        ]);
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
  DateTime _from = startOfWeek(DateTime.now());

  @override
  Widget build(BuildContext context) {
    return Column(children: [
      WeekNavigator(from: _from, onChanged: (d) => setState(() => _from = d)),
      Expanded(
        child: AsyncView<List>(
          key: ValueKey(_from),
          load: () async => (await api.get('/student/sessions',
              query: {'from': ymd(_from), 'to': ymd(_from.add(const Duration(days: 6)))}))['data'],
          builder: (context, sessions, _) => ListView(padding: const EdgeInsets.symmetric(horizontal: 12), children: [
            const ScheduleLegend(),
            if (sessions.isEmpty) const EmptyState('Tidak ada sesi pada minggu ini.', icon: Icons.event_busy),
            for (final s in sessions)
              SessionCard(
                s,
                onTap: () => _openSession(context, s),
                footer: s['attendance_status'] == null
                    ? null
                    : Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Row(children: [const Text('Kehadiran: '), StatusChip(s['attendance_status'])]),
                      ),
              ),
          ]),
        ),
      ),
    ]);
  }
}

class _ProfileTab extends StatelessWidget {
  const _ProfileTab();

  @override
  Widget build(BuildContext context) {
    return AsyncView<Map>(
      load: () async => (await api.get('/student/profile'))['data'],
      builder: (context, p, _) {
        final classes = p['classes'] as List? ?? [];
        final parents = p['parents'] as List? ?? [];
        return ListView(padding: const EdgeInsets.all(12), children: [
          ProfileHeaderCard(
            name: text(p['name']),
            subtitle: text(p['email']),
            badge: 'NIS ${text(p['nis'])}',
            accent: const Color(0xFF6D28D9),
          ),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(children: [
                InfoRow('No. HP', text(p['phone'])),
                InfoRow('Sekolah', text(p['school_name'])),
                InfoRow('Jenjang', text(p['education_level'])),
                InfoRow('Tanggal lahir', tanggal(p['birth_date'], withDay: false)),
              ]),
            ),
          ),
          if (classes.isNotEmpty) ...[
            const SectionTitle('Kelas'),
            for (final c in classes)
              Card(child: ListTile(title: Text(text(c['name'])), subtitle: Text(text(c['package_name'])))),
          ],
          if (parents.isNotEmpty) ...[
            const SectionTitle('Orang tua / wali'),
            for (final o in parents)
              Card(
                child: ListTile(title: Text(text(o['name'])), subtitle: Text('${text(o['relationship'])} • ${text(o['phone'])}')),
              ),
          ],
          const SectionTitle('Layanan & Akademik'),
          Card(
            child: ProfileMenuTile(
              icon: Icons.description_outlined,
              title: 'Rapor perkembangan',
              subtitle: 'Rekap bulanan & rapor semester Anda',
              accent: const Color(0xFF6D28D9),
              onTap: () => Navigator.push(
                  context, MaterialPageRoute(builder: (_) => const ReportsScreen(basePath: '/student/progress-reports'))),
            ),
          ),
          const SectionTitle('Keamanan Akun'),
          Card(
            child: ProfileMenuTile(
              icon: Icons.lock_outline,
              title: 'Ganti password',
              subtitle: 'Perbarui kata sandi akun Anda',
              accent: const Color(0xFF6D28D9),
              onTap: () => showChangePassword(context, (body) => api.put('/student/password', body)),
            ),
          ),
        ]);
      },
    );
  }
}
