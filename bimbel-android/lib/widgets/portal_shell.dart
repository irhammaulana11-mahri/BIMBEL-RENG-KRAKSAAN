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

/// Kerangka portal: app bar + navigasi bawah. Tab yang sudah dibuka tetap tersimpan.
class PortalShell extends StatefulWidget {
  final String portalName;
  final List<PortalTab> tabs;
  const PortalShell({super.key, required this.portalName, required this.tabs});

  @override
  State<PortalShell> createState() => _PortalShellState();
}

class _PortalShellState extends State<PortalShell> {
  int _index = 0;
  final _visited = <int>{0};
  final _reloads = <int, int>{};

  /// Buka tab tujuan notifikasi dan muat ulang isinya agar data terbaru tampil.
  void _openLink(String link) {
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
    return Scaffold(
      appBar: AppBar(
        foregroundColor: Colors.white,
        flexibleSpace: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(colors: [Color(0xFF3641F5), Color(0xFF465FFF)], begin: Alignment.centerLeft, end: Alignment.centerRight),
          ),
        ),
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(tab.label, style: const TextStyle(fontWeight: FontWeight.w700), overflow: TextOverflow.ellipsis),
          Text(
            '${widget.portalName} • ${auth.name}',
            style: TextStyle(fontSize: 12, color: Colors.white.withValues(alpha: .85)),
            overflow: TextOverflow.ellipsis,
          ),
        ]),
        actions: [
          NotificationBellButton(
            links: {for (final t in widget.tabs) ...t.links},
            onOpen: _openLink,
          ),
          IconButton(tooltip: 'Keluar', onPressed: _confirmLogout, icon: const Icon(Icons.logout)),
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
          border: Border(top: BorderSide(color: Theme.of(context).dividerColor.withValues(alpha: .15))),
        ),
        child: NavigationBar(
          selectedIndex: _index,
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
          onDestinationSelected: (i) => setState(() {
            _index = i;
            _visited.add(i);
          }),
          destinations: [for (final t in widget.tabs) NavigationDestination(icon: Icon(t.icon), label: t.label)],
        ),
      ),
    );
  }
}
