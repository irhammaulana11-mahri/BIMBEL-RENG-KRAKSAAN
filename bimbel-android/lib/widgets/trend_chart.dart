import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../utils/progress.dart';
import 'common.dart';

/// Batang enam bulan untuk satu angka berskala 0–100. Bulan terpilih ditebalkan dan diberi angka.
class TrendChart extends StatelessWidget {
  final List months;
  final String field;
  final String suffix;
  final DateTime selected;
  final ValueChanged<DateTime> onSelect;
  const TrendChart({
    super.key,
    required this.months,
    required this.field,
    this.suffix = '',
    required this.selected,
    required this.onSelect,
  });

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final selectedKey = DateFormat('yyyy-MM').format(selected);

    return Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
      for (final m in months)
        Expanded(
          child: Builder(builder: (context) {
            final value = m[field];
            final active = m['period'] == selectedKey;
            final month = DateTime.parse('${m['period']}-01');
            final style = TextStyle(
              fontSize: 11,
              fontWeight: active ? FontWeight.w800 : FontWeight.w500,
              color: active ? scheme.onSurface : scheme.onSurfaceVariant,
            );
            return Tooltip(
              message: '${m['label']}: ${value == null ? 'tidak ada data' : '${text(value)}$suffix'}',
              child: InkWell(
                borderRadius: BorderRadius.circular(8),
                onTap: () => onSelect(month),
                child: Column(children: [
                  SizedBox(
                    height: 16,
                    child: FittedBox(child: Text(active && value != null ? '${text(value)}$suffix' : '', style: style)),
                  ),
                  Container(
                    height: 64,
                    alignment: Alignment.bottomCenter,
                    decoration: BoxDecoration(border: Border(bottom: BorderSide(color: scheme.outlineVariant))),
                    child: value == null
                        ? Text('-', style: TextStyle(color: scheme.onSurfaceVariant))
                        : Container(
                            width: 22,
                            height: 64 * barFraction(value),
                            decoration: BoxDecoration(
                              color: active ? scheme.primary : scheme.primary.withValues(alpha: .4),
                              borderRadius: const BorderRadius.vertical(top: Radius.circular(4)),
                            ),
                          ),
                  ),
                  const SizedBox(height: 4),
                  Text(DateFormat('MMM', 'id_ID').format(month), style: style),
                ]),
              ),
            );
          }),
        ),
    ]);
  }
}
