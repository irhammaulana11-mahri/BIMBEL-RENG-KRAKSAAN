import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';

/*
|--------------------------------------------------------------------------
| FORMAT
|--------------------------------------------------------------------------
*/

String rupiah(dynamic value) =>
    NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0).format(num.tryParse('$value') ?? 0);

/// "2026-10-27" -> "Sel, 27 Okt 2026"
String tanggal(dynamic value, {bool withDay = true}) {
  final d = DateTime.tryParse('${value ?? ''}');
  if (d == null) return value == null ? '-' : '$value';
  return DateFormat(withDay ? 'EEE, d MMM yyyy' : 'd MMM yyyy', 'id_ID').format(d);
}

String periode(dynamic month, dynamic year) {
  final m = int.tryParse('$month');
  if (m == null || m < 1 || m > 12) return '$month/$year';
  return '${DateFormat.MMMM('id_ID').format(DateTime(2000, m))} $year';
}

String text(dynamic v, [String fallback = '-']) => (v == null || '$v'.trim().isEmpty) ? fallback : '$v';

/// Ambil label dari nilai yang bisa berupa string atau map (mis. snapshot rapor).
String label(dynamic v) {
  if (v is Map) return text(v['label'] ?? v['name'] ?? v['title']);
  return text(v);
}

String ymd(DateTime d) => DateFormat('yyyy-MM-dd').format(d);

Future<void> openUrl(BuildContext context, String? url) async {
  final uri = Uri.tryParse(url ?? '');
  final allowed = uri != null && (uri.scheme == 'https' || uri.scheme == 'http');
  if (!allowed || !await launchUrl(uri, mode: LaunchMode.externalApplication)) {
    if (context.mounted) showSnack(context, 'Tautan tidak dapat dibuka.');
  }
}

void showSnack(BuildContext context, String message, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: Text(message),
      backgroundColor: error ? Theme.of(context).colorScheme.error : null,
    ));
}

/*
|--------------------------------------------------------------------------
| STATUS
|--------------------------------------------------------------------------
*/

const _statusInfo = <String, (String, Color)>{
  'SCHEDULED': ('Terjadwal', Colors.blue),
  'RESCHEDULED': ('Dipindah', Colors.orange),
  'IN_PROGRESS': ('Berlangsung', Colors.indigo),
  'COMPLETED': ('Selesai', Colors.green),
  'CANCELLED': ('Batal', Colors.red),
  'READY': ('Siap', Colors.blue),
  'HADIR': ('Hadir', Colors.green),
  'IZIN': ('Izin', Colors.orange),
  'SAKIT': ('Sakit', Colors.purple),
  'ALPA': ('Alpa', Colors.red),
  'BELUM': ('Belum', Colors.grey),
  'SUBMITTED': ('Menunggu Nilai', Colors.orange),
  'GRADED': ('Dinilai', Colors.green),
  'UNPAID': ('Belum Bayar', Colors.red),
  'PARTIAL': ('Sebagian', Colors.orange),
  'PAID': ('Lunas', Colors.green),
  'PENDING': ('Menunggu', Colors.orange),
  'APPROVED': ('Disetujui', Colors.green),
  'VERIFIED': ('Terverifikasi', Colors.green),
  'CONFIRMED': ('Diterima', Colors.green),
  'REJECTED': ('Ditolak', Colors.red),
  // Tampilan saja: persetujuan lokasi yang dicabut Admin (di API tetap REJECTED, bertanda revoked)
  'REVOKED': ('Dicabut', Colors.deepOrange),
  // Tampilan saja: pembayaran CONFIRMED yang dibatalkan lewat reversal
  'REVERSED': ('Dibatalkan', Colors.blueGrey),
};

/// Status pengajuan untuk ditampilkan: lokasi yang dicabut tidak boleh terbaca "Ditolak".
String? requestStatus(Map request) => request['revoked'] == true ? 'REVOKED' : request['status'] as String?;

class StatusChip extends StatelessWidget {
  final String? status;
  final String prefix;
  const StatusChip(this.status, {super.key, this.prefix = ''});

  @override
  Widget build(BuildContext context) {
    final info = _statusInfo[status] ?? (text(status), Colors.grey);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3.5),
      decoration: BoxDecoration(
        color: info.$2.withValues(alpha: .12),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: info.$2.withValues(alpha: .25)),
      ),
      child: Text('$prefix${info.$1}', style: TextStyle(color: info.$2, fontSize: 11.5, fontWeight: FontWeight.w700)),
    );
  }
}

/// Pill skor ujian berwarna sesuai capaian (>= 75 hijau, >= 60 oranye, < 60 merah).
class ScoreBadge extends StatelessWidget {
  final dynamic score;
  final dynamic total;
  const ScoreBadge({super.key, required this.score, this.total});

  @override
  Widget build(BuildContext context) {
    final numVal = num.tryParse('$score') ?? 0;
    final Color color = numVal >= 75
        ? const Color(0xFF10B981)
        : numVal >= 60
            ? const Color(0xFFF59E0B)
            : const Color(0xFFEF4444);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .12),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withValues(alpha: .28)),
      ),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        Text('$score', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: color, height: 1.1)),
        if (total != null)
          Text('/$total', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: color.withValues(alpha: .8))),
      ]),
    );
  }
}

/*
|--------------------------------------------------------------------------
| LAYOUT
|--------------------------------------------------------------------------
*/

/// Memuat data lalu menampilkan loading / error (dengan tombol coba lagi) / isi.
/// Mendukung tarik-untuk-muat-ulang.
class AsyncView<T> extends StatefulWidget {
  final Future<T> Function() load;
  final Widget Function(BuildContext context, T data, Future<void> Function() reload) builder;

  const AsyncView({super.key, required this.load, required this.builder});

  @override
  State<AsyncView<T>> createState() => AsyncViewState<T>();
}

class AsyncViewState<T> extends State<AsyncView<T>> {
  late Future<T> _future;

  @override
  void initState() {
    super.initState();
    _future = widget.load();
  }

  Future<void> reload() async {
    final f = widget.load();
    // Blok {} agar callback tidak mengembalikan Future (setState menolaknya)
    setState(() {
      _future = f;
    });
    try {
      await f;
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<T>(
      future: _future,
      builder: (context, snap) {
        if (snap.connectionState != ConnectionState.done) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snap.hasError) {
          final scheme = Theme.of(context).colorScheme;
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView(padding: const EdgeInsets.symmetric(horizontal: 24), children: [
              const SizedBox(height: 110),
              Center(
                child: Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(color: scheme.errorContainer, shape: BoxShape.circle),
                  child: Icon(Icons.cloud_off_rounded, size: 40, color: scheme.onErrorContainer),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Gagal Memuat Data',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 6),
              Text(
                '${snap.error}',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: scheme.onSurfaceVariant),
              ),
              const SizedBox(height: 18),
              Center(
                child: FilledButton.tonalIcon(
                  onPressed: reload,
                  icon: const Icon(Icons.refresh_rounded, size: 18),
                  label: const Text('Coba lagi'),
                ),
              ),
            ]),
          );
        }
        return RefreshIndicator(onRefresh: reload, child: widget.builder(context, snap.data as T, reload));
      },
    );
  }
}

class SectionTitle extends StatelessWidget {
  final String title;
  final Widget? trailing;
  const SectionTitle(this.title, {super.key, this.trailing});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 20, 4, 8),
        child: Row(children: [
          Expanded(child: Text(title, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold))),
          ?trailing,
        ]),
      );
}

class EmptyState extends StatelessWidget {
  final String message;
  final IconData icon;
  const EmptyState(this.message, {super.key, this.icon = Icons.inbox_outlined});

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 32, horizontal: 16),
      child: Column(children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: scheme.primary.withValues(alpha: .08),
            shape: BoxShape.circle,
          ),
          child: Icon(icon, size: 36, color: scheme.primary.withValues(alpha: .7)),
        ),
        const SizedBox(height: 12),
        Text(
          message,
          textAlign: TextAlign.center,
          style: TextStyle(color: scheme.onSurfaceVariant, fontWeight: FontWeight.w500),
        ),
      ]),
    );
  }
}

/// Warna jenis kelas, sama dengan legenda versi web: reguler biru, private hijau, online ungu.
Color classTypeColor(dynamic type) => switch ('${type ?? ''}'.toUpperCase()) {
      'PRIVATE' => const Color(0xFF10B981),
      'ONLINE' => const Color(0xFF8B5CF6),
      _ => const Color(0xFF3B82F6),
    };

/// Banner pembuka beranda tiap portal: gradasi warna merek, sapaan, dan tanggal hari ini.
class HeroBanner extends StatelessWidget {
  final String title;
  final String? subtitle;
  final List<Color> colors;
  const HeroBanner({super.key, required this.title, this.subtitle, this.colors = const [Color(0xFF3641F5), Color(0xFF465FFF)]});

  @override
  Widget build(BuildContext context) {
    final today = DateFormat('EEEE, d MMMM yyyy', 'id_ID').format(DateTime.now());
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: LinearGradient(colors: colors, begin: Alignment.topLeft, end: Alignment.bottomRight),
        boxShadow: [BoxShadow(color: colors.first.withValues(alpha: .25), blurRadius: 14, offset: const Offset(0, 6))],
      ),
      child: Stack(children: [
        Positioned(right: -20, top: -30, child: CircleAvatar(radius: 46, backgroundColor: Colors.white.withValues(alpha: .10))),
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(today.toUpperCase(), style: TextStyle(color: Colors.white.withValues(alpha: .75), fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: .8)),
          const SizedBox(height: 4),
          Text(title, style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800)),
          if (subtitle != null) ...[
            const SizedBox(height: 2),
            Text(subtitle!, style: TextStyle(color: Colors.white.withValues(alpha: .85), fontSize: 13)),
          ],
        ]),
      ]),
    );
  }
}

class StatCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color color;
  const StatCard({super.key, required this.label, required this.value, required this.icon, this.color = const Color(0xFF465FFF)});

  // Kartu berwarna lembut: latar gradasi tipis, ikon berlatar warna solid, angka berwarna
  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: [color.withValues(alpha: .14), color.withValues(alpha: .04)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
        padding: const EdgeInsets.all(12),
        child: Row(children: [
          Container(
            padding: const EdgeInsets.all(9),
            decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(12)),
            child: Icon(icon, color: Colors.white, size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Text(value, style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: color)),
              ),
              const SizedBox(height: 2),
              Text(
                label,
                style: TextStyle(fontSize: 11.5, height: 1.2, fontWeight: FontWeight.w500, color: scheme.onSurfaceVariant),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ]),
          ),
        ]),
      ),
    );
  }
}

/// Dua kartu statistik per baris.
class StatGrid extends StatelessWidget {
  final List<Widget> children;
  const StatGrid(this.children, {super.key});

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < children.length; i += 2) {
      rows.add(Row(children: [
        Expanded(child: children[i]),
        Expanded(child: i + 1 < children.length ? children[i + 1] : const SizedBox()),
      ]));
    }
    return Column(children: rows);
  }
}

class InfoRow extends StatelessWidget {
  final String label;
  final String value;
  const InfoRow(this.label, this.value, {super.key});

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        SizedBox(width: 120, child: Text(label, style: TextStyle(fontSize: 13, color: scheme.onSurfaceVariant))),
        Expanded(child: Text(value, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600))),
      ]),
    );
  }
}

/// Kartu identitas profil di bagian atas tab Profil semua portal.
class ProfileHeaderCard extends StatelessWidget {
  final String name;
  final String? subtitle;
  final String? badge;
  final Color accent;
  const ProfileHeaderCard({
    super.key,
    required this.name,
    this.subtitle,
    this.badge,
    this.accent = const Color(0xFF465FFF),
  });

  String _initials(String raw) {
    final parts = raw.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).take(2).toList();
    if (parts.isEmpty) return 'U';
    return parts.map((w) => w[0].toUpperCase()).join();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(children: [
          Container(
            width: 54,
            height: 54,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [accent, accent.withValues(alpha: .78)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              shape: BoxShape.circle,
            ),
            alignment: Alignment.center,
            child: Text(
              _initials(name),
              style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800), overflow: TextOverflow.ellipsis),
              if (subtitle != null && subtitle!.isNotEmpty && subtitle != '-') ...[
                const SizedBox(height: 2),
                Text(subtitle!, style: TextStyle(fontSize: 12.5, color: scheme.onSurfaceVariant), overflow: TextOverflow.ellipsis),
              ],
              if (badge != null && badge!.isNotEmpty) ...[
                const SizedBox(height: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
                  decoration: BoxDecoration(
                    color: accent.withValues(alpha: .12),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(badge!, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: accent)),
                ),
              ],
            ]),
          ),
        ]),
      ),
    );
  }
}

/// AppBar sub-halaman yang seragam dengan PortalShell (latar bersih + garis batas 1px).
PreferredSizeWidget subPageAppBar(BuildContext context, String title, {PreferredSizeWidget? bottom}) {
  final dark = Theme.of(context).brightness == Brightness.dark;
  final bg = dark ? const Color(0xFF111827) : Colors.white;
  final borderCol = dark ? const Color(0xFF273449) : const Color(0xFFE2E8F0);
  final fg = dark ? Colors.white : const Color(0xFF0F172A);
  return AppBar(
    backgroundColor: bg,
    foregroundColor: fg,
    surfaceTintColor: Colors.transparent,
    title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
    bottom: bottom ??
        PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: borderCol),
        ),
  );
}

/// Baris menu di halaman Profil dengan wadah ikon berwarna lembut.
class ProfileMenuTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final Color accent;
  final VoidCallback onTap;
  const ProfileMenuTile({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.accent = const Color(0xFF465FFF),
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Container(
        width: 38,
        height: 38,
        decoration: BoxDecoration(
          color: accent.withValues(alpha: .10),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Icon(icon, color: accent, size: 20),
      ),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
      subtitle: subtitle != null ? Text(subtitle!, style: const TextStyle(fontSize: 12)) : null,
      trailing: const Icon(Icons.chevron_right_rounded),
      onTap: onTap,
    );
  }
}

String _classTypeLabel(dynamic type) => switch ('${type ?? ''}'.toUpperCase()) {
      'PRIVATE' => 'Private',
      'ONLINE' => 'Online',
      'REGULER' => 'Reguler',
      _ => '',
    };

/// Kartu sesi jadwal yang dipakai ketiga portal.
class SessionCard extends StatelessWidget {
  final Map session;
  final VoidCallback? onTap;
  final Widget? footer;
  final bool showDate;
  const SessionCard(this.session, {super.key, this.onTap, this.footer, this.showDate = true});

  @override
  Widget build(BuildContext context) {
    final s = session;
    final scheme = Theme.of(context).colorScheme;
    final place = [s['location_name'] ?? s['location'], s['room_name']].where((e) => e != null && '$e'.isNotEmpty).join(' • ');
    final accent = classTypeColor(s['class_type']);
    final typeLabel = _classTypeLabel(s['class_type']);
    final timeRange = '${text(s['start_time'] ?? s['time'])} - ${text(s['end_time'])}';

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Container(
          decoration: BoxDecoration(border: Border(left: BorderSide(color: accent, width: 5))),
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(text(s['subject_name']), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                  if (s['class_name'] != null || typeLabel.isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Wrap(spacing: 6, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
                      if (typeLabel.isNotEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1.5),
                          decoration: BoxDecoration(
                            color: accent.withValues(alpha: .12),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(typeLabel, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: accent)),
                        ),
                      if (s['class_name'] != null)
                        Text(
                          text(s['class_name']),
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: scheme.onSurfaceVariant),
                        ),
                    ]),
                  ],
                ]),
              ),
              const SizedBox(width: 8),
              StatusChip(s['status']),
            ]),
            const SizedBox(height: 10),
            Wrap(spacing: 8, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: scheme.primary.withValues(alpha: .08),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  Icon(Icons.access_time_rounded, size: 13.5, color: scheme.primary),
                  const SizedBox(width: 4),
                  Text(timeRange, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: scheme.primary)),
                ]),
              ),
              if (showDate && s['session_date'] != null)
                Row(mainAxisSize: MainAxisSize.min, children: [
                  Icon(Icons.calendar_today_outlined, size: 13, color: scheme.onSurfaceVariant),
                  const SizedBox(width: 4),
                  Text(tanggal(s['session_date']), style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500, color: scheme.onSurface)),
                ]),
            ]),
            if (s['tentor_name'] != null || place.isNotEmpty) ...[
              const SizedBox(height: 8),
              if (s['tentor_name'] != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 3),
                  child: Row(children: [
                    Icon(Icons.person_outline, size: 14, color: scheme.onSurfaceVariant),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        text(s['tentor_name']),
                        style: TextStyle(fontSize: 12.5, color: scheme.onSurfaceVariant),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ]),
                ),
              if (place.isNotEmpty)
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Icon(
                    '${s['class_type']}'.toUpperCase() == 'ONLINE' ? Icons.videocam_outlined : Icons.location_on_outlined,
                    size: 14,
                    color: scheme.onSurfaceVariant,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      place,
                      style: TextStyle(fontSize: 12.5, color: scheme.onSurfaceVariant),
                    ),
                  ),
                ]),
            ],
            if (s['meeting_url'] != null && '${s['meeting_url']}'.isNotEmpty)
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: () => openUrl(context, s['meeting_url']),
                  icon: const Icon(Icons.videocam_outlined, size: 18),
                  label: const Text('Buka link meeting'),
                ),
              ),
            ?footer,
          ]),
        ),
      ),
    );
  }
}

/// Legenda ringkas warna jenis kelas (selaras dengan Web).
class ScheduleLegend extends StatelessWidget {
  const ScheduleLegend({super.key});

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    const items = [
      ('Reguler', Color(0xFF3B82F6)),
      ('Private', Color(0xFF10B981)),
      ('Online', Color(0xFF8B5CF6)),
    ];
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 2, 16, 6),
      child: Wrap(spacing: 14, runSpacing: 4, children: [
        for (final item in items)
          Row(mainAxisSize: MainAxisSize.min, children: [
            Container(width: 8, height: 8, decoration: BoxDecoration(color: item.$2, shape: BoxShape.circle)),
            const SizedBox(width: 5),
            Text(item.$1, style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: scheme.onSurfaceVariant)),
          ]),
      ]),
    );
  }
}

/// Pilih rentang tanggal jadwal (maks. 62 hari, sesuai batas API).
class WeekNavigator extends StatelessWidget {
  final DateTime from;
  final ValueChanged<DateTime> onChanged;
  const WeekNavigator({super.key, required this.from, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    final to = from.add(const Duration(days: 6));
    final currentWeek = startOfWeek(DateTime.now());
    final isCurrentWeek = from.year == currentWeek.year && from.month == currentWeek.month && from.day == currentWeek.day;
    final scheme = Theme.of(context).colorScheme;

    return Card(
      margin: const EdgeInsets.fromLTRB(12, 10, 12, 4),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
        child: Row(children: [
          IconButton(
            tooltip: 'Minggu sebelumnya',
            onPressed: () => onChanged(from.subtract(const Duration(days: 7))),
            icon: const Icon(Icons.chevron_left_rounded),
          ),
          Expanded(
            child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              Icon(Icons.date_range_outlined, size: 15, color: scheme.primary),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  '${tanggal(ymd(from), withDay: false)} - ${tanggal(ymd(to), withDay: false)}',
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              if (!isCurrentWeek) ...[
                const SizedBox(width: 8),
                ActionChip(
                  label: const Text('Minggu ini', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                  visualDensity: VisualDensity.compact,
                  padding: EdgeInsets.zero,
                  onPressed: () => onChanged(currentWeek),
                ),
              ],
            ]),
          ),
          IconButton(
            tooltip: 'Minggu berikutnya',
            onPressed: () => onChanged(from.add(const Duration(days: 7))),
            icon: const Icon(Icons.chevron_right_rounded),
          ),
        ]),
      ),
    );
  }
}

DateTime startOfWeek(DateTime d) => DateTime(d.year, d.month, d.day).subtract(Duration(days: d.weekday - 1));

/// Dialog ganti password (endpoint per portal).
Future<void> showChangePassword(BuildContext context, Future<void> Function(Map<String, dynamic> body) submit) {
  final current = TextEditingController();
  final password = TextEditingController();
  final confirm = TextEditingController();
  var saving = false;

  return showDialog(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) => AlertDialog(
        title: const Text('Ganti Password'),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            TextField(controller: current, obscureText: true, decoration: const InputDecoration(labelText: 'Password lama')),
            TextField(controller: password, obscureText: true, decoration: const InputDecoration(labelText: 'Password baru')),
            TextField(controller: confirm, obscureText: true, decoration: const InputDecoration(labelText: 'Ulangi password baru')),
          ]),
        ),
        actions: [
          TextButton(onPressed: saving ? null : () => Navigator.pop(ctx), child: const Text('Batal')),
          FilledButton(
            onPressed: saving
                ? null
                : () async {
                    setState(() => saving = true);
                    try {
                      await submit({
                        'current_password': current.text,
                        'password': password.text,
                        'password_confirmation': confirm.text,
                      });
                      if (ctx.mounted) Navigator.pop(ctx);
                      if (context.mounted) showSnack(context, 'Password diperbarui.');
                    } catch (e) {
                      if (ctx.mounted) showSnack(ctx, '$e', error: true);
                      setState(() => saving = false);
                    }
                  },
            child: const Text('Simpan'),
          ),
        ],
      ),
    ),
  );
}


/*
|--------------------------------------------------------------------------
| FILTER BULAN (MONTH-YEAR DATE PICKER)
|--------------------------------------------------------------------------
*/

const _indoMonthsFull = [
  'januari', 'februari', 'maret', 'april', 'mei', 'juni',
  'juli', 'agustus', 'september', 'oktober', 'november', 'desember',
];
const _indoMonthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

String? monthKeyFrom(dynamic raw) {
  final dt = DateTime.tryParse(text(raw, ''));
  if (dt == null) return null;
  return '${dt.year}-${dt.month.toString().padLeft(2, '0')}';
}

String? monthKeyFromYearMonth(dynamic month, dynamic year) {
  final m = int.tryParse('${month ?? ''}');
  final y = int.tryParse('${year ?? ''}');
  if (m == null || y == null || m < 1 || m > 12) return null;
  return '$y-${m.toString().padLeft(2, '0')}';
}

String? monthKeyFromIndoPeriod(dynamic raw) {
  final s = text(raw, '').trim().toLowerCase();
  final parts = s.split(RegExp(r'\s+'));
  if (parts.length != 2) return null;
  final mIdx = _indoMonthsFull.indexOf(parts[0]);
  final year = int.tryParse(parts[1]);
  if (mIdx == -1 || year == null) return null;
  return '$year-${(mIdx + 1).toString().padLeft(2, '0')}';
}

String formatMonthKey(String key) {
  final parts = key.split('-');
  if (parts.length == 2) {
    final y = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1]);
    if (y != null && m != null) return periode(m, y);
  }
  return key;
}

class MonthOption {
  const MonthOption(this.value, this.label, this.count);
  final String value;
  final String label;
  final int count;
}

/// Dialog pemilih Bulan & Tahun bergaya Material Date Picker.
Future<String?> showMonthYearPickerDialog(
  BuildContext context, {
  String? selected,
  List<MonthOption> options = const [],
  int? totalCount,
  String unitLabel = 'data',
  Color accent = const Color(0xFF465FFF),
  bool allowAll = true,
  int? initialYear,
}) {
  final countMap = {for (final o in options) o.value: o.count};
  int startYear = initialYear ?? DateTime.now().year;
  if (selected != null) {
    startYear = int.tryParse(selected.split('-').first) ?? startYear;
  } else if (options.isNotEmpty) {
    startYear = int.tryParse(options.first.value.split('-').first) ?? startYear;
  }

  final activeLabel = selected == null
      ? (totalCount != null ? 'Semua bulan ($totalCount)' : 'Semua bulan')
      : (options.cast<MonthOption?>().firstWhere((o) => o?.value == selected, orElse: () => null)?.label ??
          formatMonthKey(selected));

  return showDialog<String?>(
    context: context,
    builder: (dlgCtx) {
      int year = startYear;
      return StatefulBuilder(
        builder: (ctx, setDlgState) => Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          clipBehavior: Clip.antiAlias,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 340),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.fromLTRB(20, 16, 20, 14),
                  color: accent,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'FILTER BULAN',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          letterSpacing: .8,
                          color: Colors.white.withValues(alpha: .8),
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        activeLabel,
                        style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: Colors.white),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 4),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      IconButton(
                        onPressed: () => setDlgState(() => year--),
                        icon: const Icon(Icons.chevron_left),
                        tooltip: 'Tahun sebelumnya',
                      ),
                      Text('$year', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                      IconButton(
                        onPressed: () => setDlgState(() => year++),
                        icon: const Icon(Icons.chevron_right),
                        tooltip: 'Tahun berikutnya',
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 0, 14, 8),
                  child: GridView.count(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    crossAxisCount: 3,
                    mainAxisSpacing: 8,
                    crossAxisSpacing: 8,
                    childAspectRatio: 2.1,
                    children: [
                      for (var m = 1; m <= 12; m++)
                        Builder(builder: (context) {
                          final key = '$year-${m.toString().padLeft(2, '0')}';
                          final cnt = countMap[key] ?? 0;
                          final isSelected = selected == key;
                          final hasData = cnt > 0;
                          return InkWell(
                            borderRadius: BorderRadius.circular(12),
                            onTap: () => Navigator.pop(dlgCtx, key),
                            child: Container(
                              decoration: BoxDecoration(
                                color: isSelected
                                    ? accent
                                    : hasData
                                        ? accent.withValues(alpha: .07)
                                        : null,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: isSelected
                                      ? accent
                                      : hasData
                                          ? accent.withValues(alpha: .30)
                                          : Theme.of(ctx).colorScheme.outlineVariant.withValues(alpha: .5),
                                ),
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    _indoMonthsShort[m - 1],
                                    style: TextStyle(
                                      fontSize: 13,
                                      fontWeight: isSelected || hasData ? FontWeight.w700 : FontWeight.w500,
                                      color: isSelected
                                          ? Colors.white
                                          : hasData
                                              ? accent
                                              : Theme.of(ctx).colorScheme.onSurfaceVariant,
                                    ),
                                  ),
                                  if (hasData)
                                    Text(
                                      '$cnt $unitLabel',
                                      style: TextStyle(
                                        fontSize: 9.5,
                                        fontWeight: FontWeight.w600,
                                        color: isSelected ? Colors.white.withValues(alpha: .9) : accent.withValues(alpha: .8),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                          );
                        }),
                    ],
                  ),
                ),
                const Divider(height: 1),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  child: Row(
                    mainAxisAlignment: allowAll ? MainAxisAlignment.spaceBetween : MainAxisAlignment.end,
                    children: [
                      if (allowAll)
                        TextButton(
                          onPressed: () => Navigator.pop(dlgCtx, ''),
                          child: Text(totalCount != null ? 'Semua bulan ($totalCount)' : 'Semua bulan'),
                        ),
                      TextButton(
                        onPressed: () => Navigator.pop(dlgCtx, null),
                        child: const Text('Tutup'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}

class MonthFilterButton extends StatelessWidget {
  const MonthFilterButton({
    super.key,
    required this.selected,
    required this.totalCount,
    required this.unitLabel,
    required this.options,
    required this.onSelected,
    this.accent = const Color(0xFF465FFF),
  });

  final String? selected;
  final int totalCount;
  final String unitLabel;
  final List<MonthOption> options;
  final ValueChanged<String?> onSelected;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final active = selected == null
        ? null
        : options.cast<MonthOption?>().firstWhere((o) => o?.value == selected, orElse: () => null);
    final label = selected == null
        ? 'Semua bulan ($totalCount)'
        : '${active?.label ?? formatMonthKey(selected!)} (${active?.count ?? 0})';
    final isFiltered = selected != null;

    return OutlinedButton(
      style: OutlinedButton.styleFrom(
        backgroundColor: isFiltered ? accent.withValues(alpha: .08) : null,
        foregroundColor: isFiltered ? accent : Theme.of(context).colorScheme.onSurface,
        side: BorderSide(color: isFiltered ? accent.withValues(alpha: .45) : Theme.of(context).colorScheme.outlineVariant),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        minimumSize: Size.zero,
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      ),
      onPressed: () async {
        final picked = await showMonthYearPickerDialog(
          context,
          selected: selected,
          options: options,
          totalCount: totalCount,
          unitLabel: unitLabel,
          accent: accent,
        );
        if (picked == null) return;
        onSelected(picked.isEmpty ? null : picked);
      },
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.calendar_month_outlined, size: 15, color: isFiltered ? accent : Theme.of(context).colorScheme.onSurfaceVariant),
          const SizedBox(width: 6),
          Text(label, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
          const SizedBox(width: 2),
          const Icon(Icons.keyboard_arrow_down_rounded, size: 17),
        ],
      ),
    );
  }
}
