import 'package:flutter/material.dart';

import '../auth/auth_state.dart';
import 'notifications.dart';

class PortalTab {
  final String label;
  final IconData icon;
  final Widget body;

  /// Tautan notifikasi yang dibuka di tab ini (sama dengan alamat halaman versi web).
  final List<String> links;
  const PortalTab(this.label, this.icon, this.body, {this.links = const []});
}

/// Kerangka portal: app bar bersih + navigasi bawah selaras warna role. Tab yang sudah dibuka tetap tersimpan.
class PortalShell extends StatefulWidget {
  final String portalName;
  final Color accentColor;
  final List<PortalTab> tabs;

  /// Tautan notifikasi yang tujuannya bukan tab, dibuka sebagai halaman baru.
  final Map<String, WidgetBuilder> pages;
  const PortalShell({
    super.key,
    required this.portalName,
    this.accentColor = const Color(0xFF465FFF),
    required this.tabs,
    this.pages = const {},
  });

  @override
  State<PortalShell> createState() => _PortalShellState();
}

class _PortalShellState extends State<PortalShell> {
  int _index = 0;
  final _visited = <int>{0};
  final _reloads = <int, int>{};

  /// Buka tab tujuan notifikasi dan muat ulang isinya agar data terbaru tampil.
  void _openLink(String link) {
    final page = widget.pages[link];
    if (page != null) {
      Navigator.push(context, MaterialPageRoute(builder: page));
      return;
    }
    final i = widget.tabs.indexWhere((t) => t.links.contains(link));
    if (i < 0) return;
    setState(() {
      _index = i;
      _visited.add(i);
      _reloads[i] = (_reloads[i] ?? 0) + 1;
    });
  }

  Future<void> _confirmLogout() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Keluar'),
        content: const Text('Keluar dari akun ini?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Batal')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Keluar')),
        ],
      ),
    );
    if (ok == true) await auth.logout();
  }

  @override
  Widget build(BuildContext context) {
    final tab = widget.tabs[_index];
    final dark = Theme.of(context).brightness == Brightness.dark;
    final accent = widget.accentColor;
    final surfaceBg = dark ? const Color(0xFF111827) : Colors.white;
    final borderCol = dark ? const Color(0xFF273449) : const Color(0xFFE2E8F0);
    final titleColor = dark ? Colors.white : const Color(0xFF0F172A);
    final subColor = dark ? const Color(0xFF94A3B8) : const Color(0xFF64748B);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: surfaceBg,
        foregroundColor: titleColor,
        surfaceTintColor: Colors.transparent,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Container(height: 1, color: borderCol),
        ),
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(
            tab.label,
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18, color: titleColor),
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 2),
          Row(children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1.5),
              decoration: BoxDecoration(
                color: accent.withValues(alpha: dark ? .22 : .10),
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(
                widget.portalName.toUpperCase(),
                style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: accent, letterSpacing: .4),
              ),
            ),
            const SizedBox(width: 6),
            Expanded(
              child: Text(
                auth.name,
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: subColor),
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ]),
        ]),
        actions: [
          NotificationBellButton(
            links: {for (final t in widget.tabs) ...t.links, ...widget.pages.keys},
            onOpen: _openLink,
          ),
          IconButton(tooltip: 'Keluar', onPressed: _confirmLogout, icon: const Icon(Icons.logout_rounded)),
        ],
      ),
      body: IndexedStack(
        index: _index,
        children: [
          for (var i = 0; i < widget.tabs.length; i++)
            _visited.contains(i)
                ? KeyedSubtree(key: ValueKey('$i-${_reloads[i] ?? 0}'), child: widget.tabs[i].body)
                : const SizedBox(),
        ],
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: borderCol)),
        ),
        child: NavigationBar(
          selectedIndex: _index,
          indicatorColor: accent.withValues(alpha: dark ? .22 : .12),
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
          onDestinationSelected: (i) => setState(() {
            _index = i;
            _visited.add(i);
          }),
          destinations: [
            for (final t in widget.tabs)
              NavigationDestination(
                icon: Icon(t.icon),
                selectedIcon: Icon(t.icon, color: accent),
                label: t.label,
              ),
          ],
        ),
      ),
    );
  }
}
