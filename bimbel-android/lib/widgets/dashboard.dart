import 'package:flutter/material.dart';

import 'common.dart';

// Komponen beranda, padanan panel gelap dan daftar "Perlu Tindakan" dashboard web.

/// Panel gelap sorotan: judul, sampai tiga angka utama, lalu isi pendukung (teks putih).
class HighlightCard extends StatelessWidget {
  final String title;
  final IconData icon;
  final List<({String label, String value, Color? color})> figures;
  final List<Widget> children;
  const HighlightCard({super.key, required this.title, required this.icon, this.figures = const [], this.children = const []});

  static const muted = Color(0xFF94A3B8);

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: const LinearGradient(colors: [Color(0xFF0F172A), Color(0xFF1E293B)], begin: Alignment.topLeft, end: Alignment.bottomRight),
      ),
      child: DefaultTextStyle.merge(
        style: const TextStyle(color: Colors.white),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Icon(icon, size: 16, color: const Color(0xFF93C5FD)),
            const SizedBox(width: 8),
            Expanded(child: Text(title.toUpperCase(), style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, letterSpacing: .6))),
          ]),
          const Divider(color: Colors.white12, height: 20),
          if (figures.isNotEmpty)
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              for (final f in figures)
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(f.label.toUpperCase(), style: const TextStyle(fontSize: 10, color: muted, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 2),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Text(f.value, style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: f.color ?? Colors.white)),
                      ),
                    ]),
                  ),
                ),
            ]),
          ...children,
        ]),
      ),
    );
  }
}

/// Daftar pekerjaan: yang menunggu disorot dan bisa diketuk, yang nol tetap tertulis.
class ActionList extends StatelessWidget {
  final String title;
  final List items;
  final void Function(Map item) onTap;
  const ActionList({super.key, this.title = 'Perlu tindakan', required this.items, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final total = items.fold<int>(0, (sum, i) => sum + ((i['count'] ?? 0) as num).toInt());

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      SectionTitle('$title ($total)'),
      Card(
        child: Column(children: [
          for (final item in items)
            ListTile(
              dense: true,
              leading: Icon(
                item['count'] > 0 ? Icons.warning_amber : Icons.inbox_outlined,
                color: item['count'] > 0 ? Colors.orange : Colors.grey,
              ),
              title: Text(text(item['label']), style: const TextStyle(fontWeight: FontWeight.w600)),
              trailing: Text('${item['count']}', style: const TextStyle(fontWeight: FontWeight.w800)),
              onTap: item['count'] > 0 ? () => onTap(item as Map) : null,
            ),
        ]),
      ),
    ]);
  }
}
