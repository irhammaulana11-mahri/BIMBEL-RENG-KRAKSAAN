import 'package:flutter/material.dart';

import '../utils/agenda.dart';
import 'common.dart';

/// Agenda jadwal untuk ketiga portal: tab Mendatang/Riwayat/Per bulan dan sesi per hari.
class AgendaView extends StatefulWidget {
  final Future<List> Function(String tab, DateTime month) load;
  final Widget Function(BuildContext context, Map session, Future<void> Function() reload) card;
  final Widget? header;
  /// Saringan tambahan pemakai; berubah berarti dimuat ulang.
  final Object? filter;
  final String emptyText;

  const AgendaView({super.key, required this.load, required this.card, this.header, this.filter, this.emptyText = 'Tidak ada sesi.'});

  @override
  State<AgendaView> createState() => _AgendaViewState();
}

class _AgendaViewState extends State<AgendaView> {
  String _tab = 'upcoming';
  DateTime _month = DateTime(DateTime.now().year, DateTime.now().month);

  @override
  Widget build(BuildContext context) {
    return Column(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
        child: SizedBox(
          width: double.infinity,
          child: SegmentedButton<String>(
            showSelectedIcon: false,
            segments: [
              for (final (value, label) in agendaTabs) ButtonSegment(value: value, label: Text(label, maxLines: 1, softWrap: false)),
            ],
            selected: {_tab},
            onSelectionChanged: (v) => setState(() => _tab = v.first),
          ),
        ),
      ),
      if (_tab == 'month')
        Row(children: [
          IconButton(
            tooltip: 'Bulan sebelumnya',
            onPressed: () => setState(() => _month = DateTime(_month.year, _month.month - 1)),
            icon: const Icon(Icons.chevron_left),
          ),
          Expanded(child: Text(periode(_month.month, _month.year), textAlign: TextAlign.center)),
          IconButton(
            tooltip: 'Bulan berikutnya',
            onPressed: () => setState(() => _month = DateTime(_month.year, _month.month + 1)),
            icon: const Icon(Icons.chevron_right),
          ),
        ]),
      ?widget.header,
      Expanded(
        child: AsyncView<List>(
          key: ValueKey('$_tab$_month${widget.filter}'),
          load: () => widget.load(_tab, _month),
          builder: (context, sessions, reload) => RefreshIndicator(
            onRefresh: reload,
            child: ListView(padding: const EdgeInsets.symmetric(horizontal: 12), children: [
              const ScheduleLegend(),
              if (sessions.isEmpty) EmptyState(widget.emptyText, icon: Icons.event_busy),
              for (final (date, items) in groupByDay(sessions, _tab)) ...[
                SectionTitle(dayHeading(date, DateTime.now())),
                for (final s in items) widget.card(context, s, reload),
              ],
            ]),
          ),
        ),
      ),
    ]);
  }
}
