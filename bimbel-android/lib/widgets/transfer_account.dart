import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'common.dart';

/// Rekening bimbel tujuan transfer; tidak tampil bila belum diatur di server (sama dengan web).
class TransferAccountCard extends StatelessWidget {
  final Map? account;
  const TransferAccountCard(this.account, {super.key});

  @override
  Widget build(BuildContext context) {
    final a = account;
    if (a == null) return const SizedBox.shrink();
    final holder = '${a['holder'] ?? ''}';

    return Card(
      color: Colors.blue.withValues(alpha: .08),
      child: ListTile(
        leading: const Icon(Icons.account_balance_outlined, color: Colors.blue),
        title: Text('Transfer ke ${a['bank']}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
        subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('${a['number']}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          if (holder.isNotEmpty) Text('a.n. $holder'),
        ]),
        trailing: IconButton(
          tooltip: 'Salin nomor rekening',
          icon: const Icon(Icons.copy),
          onPressed: () {
            Clipboard.setData(ClipboardData(text: '${a['number']}'.replaceAll(RegExp(r'[^0-9]'), '')));
            showSnack(context, 'Nomor rekening disalin.');
          },
        ),
      ),
    );
  }
}
