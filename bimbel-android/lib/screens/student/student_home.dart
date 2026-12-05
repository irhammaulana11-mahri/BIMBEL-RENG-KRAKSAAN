import 'package:flutter/material.dart';

import '../../api/api_client.dart';
import '../../widgets/common.dart';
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

  @override
  Widget build(BuildContext context) {
    return AsyncView<Map>(
      load: () async => (await api.get('/student/dashboard'))['data'],
      builder: (context, d, _) {
        final att = d['attendance'] ?? {};
        final today = d['today_sessions'] as List? ?? [];
        final upcoming = d['upcoming_sessions'] as List? ?? [];
        final materials = d['recent_materials'] as List? ?? [];
        final classes = d['classes'] as List? ?? [];
        return ListView(padding: const EdgeInsets.all(12), children: [
          HeroBanner(title: 'Halo, ${text(d['student']?['name'])}', subtitle: 'Semangat belajar hari ini!', colors: const [Color(0xFF6D28D9), Color(0xFF4F46E5)]),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: Text(
              'NIS ${text(d['student']?['nis'])}',
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Theme.of(context).colorScheme.onSurfaceVariant),
            ),
          ),
          const SizedBox(height: 12),
          StatGrid([
            StatCard(
                label: 'Kehadiran ${text(att['period'], '')}',
                value: percentText(att['percentage']),
                icon: Icons.fact_check_outlined,
                color: Colors.green),
            StatCard(label: 'Kelas diikuti', value: '${classes.length}', icon: Icons.groups_outlined),
          ]),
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
