import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../../api/api_client.dart';
import '../../utils/billing.dart';
import '../../widgets/common.dart';
import '../../widgets/file_opener.dart';
import '../../widgets/transfer_account.dart';

class ParentBillingTab extends StatefulWidget {
  const ParentBillingTab({super.key});

  @override
  State<ParentBillingTab> createState() => _ParentBillingTabState();
}

class _ParentBillingTabState extends State<ParentBillingTab> {
  String _status = 'OPEN';
  String? _selectedPeriod;

  @override
  Widget build(BuildContext context) {
    return Column(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
        child: SizedBox(
          width: double.infinity,
          child: SegmentedButton<String>(
            showSelectedIcon: false,
            style: SegmentedButton.styleFrom(
              visualDensity: VisualDensity.compact,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
            ),
            segments: const [
              ButtonSegment(value: 'OPEN', label: Text('Belum lunas', maxLines: 1, softWrap: false)),
              ButtonSegment(value: 'PAID', label: Text('Lunas', maxLines: 1, softWrap: false)),
              ButtonSegment(value: '', label: Text('Semua', maxLines: 1, softWrap: false)),
            ],
            selected: {_status},
            onSelectionChanged: (v) => setState(() {
              _status = v.first;
              _selectedPeriod = null;
            }),
          ),
        ),
      ),
      Expanded(
        child: AsyncView<Map>(
          key: ValueKey(_status),
          load: () async => await api.get('/parent/invoices', query: {'status': _status}),
          builder: (context, res, reload) {
            final invoices = res['data'] as List? ?? [];
            final summary = res['summary'] ?? {};
            final overdueCount = int.tryParse('${summary['overdue_count'] ?? 0}') ?? 0;
            String? invoiceMonth(Map i) =>
                monthKeyFromYearMonth(i['period_month'], i['period_year']) ?? monthKeyFrom(i['due_date']);
            final counts = <String, int>{};
            for (final i in invoices) {
              final k = invoiceMonth(i as Map);
              if (k != null) counts[k] = (counts[k] ?? 0) + 1;
            }
            final months = counts.keys.toList()..sort((a, b) => b.compareTo(a));
            final filtered = sortBills(_selectedPeriod == null
                ? invoices
                : invoices.where((i) => invoiceMonth(i as Map) == _selectedPeriod).toList());
            return ListView(padding: const EdgeInsets.all(12), children: [
              StatGrid([
                StatCard(
                    label: 'Sisa tagihan',
                    value: rupiah(summary['outstanding']),
                    icon: Icons.account_balance_wallet_outlined,
                    color: Colors.red),
                StatCard(
                    label: 'Tagihan aktif',
                    value: '${summary['open_count'] ?? 0}',
                    icon: Icons.receipt_long_outlined,
                    color: Colors.blue),
              ]),
              if (overdueCount > 0)
                Container(
                  margin: const EdgeInsets.fromLTRB(4, 8, 4, 0),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(
                    color: Colors.orange.withValues(alpha: .12),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.orange.withValues(alpha: .35)),
                  ),
                  child: Row(children: [
                    const Icon(Icons.warning_amber_rounded, color: Colors.orange, size: 20),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        '$overdueCount tagihan telah melewati jatuh tempo.',
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Colors.deepOrange),
                      ),
                    ),
                  ]),
                ),
              if ((summary['open_count'] ?? 0) > 0) TransferAccountCard(res['payment_account'] as Map?),
              if (invoices.isNotEmpty)
                SectionTitle(
                  'Daftar tagihan',
                  trailing: months.isEmpty
                      ? null
                      : MonthFilterButton(
                          selected: _selectedPeriod,
                          totalCount: invoices.length,
                          unitLabel: 'tagihan',
                          accent: const Color(0xFF047857),
                          options: [
                            for (final m in months) MonthOption(m, formatMonthKey(m), counts[m] ?? 0),
                          ],
                          onSelected: (v) => setState(() => _selectedPeriod = v),
                        ),
                )
              else
                const SizedBox(height: 8),
              if (filtered.isEmpty) const EmptyState('Tidak ada tagihan.', icon: Icons.receipt_long_outlined),
              for (final i in filtered)
                _BillCard(
                  i as Map,
                  onTap: () async {
                    await Navigator.push(context, MaterialPageRoute(builder: (_) => InvoiceDetailScreen(i['id'])));
                    reload();
                  },
                ),
            ]);
          },
        ),
      ),
    ]);
  }
}

/// Satu tagihan: yang lewat jatuh tempo, sedang diperiksa, atau ditolak langsung terlihat.
class _BillCard extends StatelessWidget {
  final Map bill;
  final VoidCallback onTap;
  const _BillCard(this.bill, {required this.onTap});

  @override
  Widget build(BuildContext context) {
    final due = dueLabel(bill, DateTime.now());
    final rejection = lastRejection(bill);
    final color = switch (due.tone) {
      DueTone.overdue => Colors.red.shade800,
      DueTone.soon => Colors.orange.shade900,
      DueTone.normal => Colors.grey.shade700,
    };
    return Card(
      child: ListTile(
        title: Text(
            '${text(bill['student_name'])} • '
            '${bill['invoice_type'] == 'ADJUSTMENT' ? 'Penyesuaian (koreksi absensi)' : periode(bill['period_month'], bill['period_year'])}',
            style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('${text(bill['invoice_no'])} • ${text(bill['class_name'])}'),
          Text(due.text, style: TextStyle(color: color, fontWeight: FontWeight.w700)),
          if (bill['has_pending_payment'] == true)
            Text('Terkirim • sedang diperiksa admin',
                style: TextStyle(color: Colors.orange.shade900, fontWeight: FontWeight.w600)),
          if (rejection != null)
            Text('Bukti ditolak: $rejection. Ketuk untuk unggah ulang.',
                style: TextStyle(color: Colors.red.shade800, fontWeight: FontWeight.w600)),
        ]),
        trailing: Row(mainAxisSize: MainAxisSize.min, children: [
          Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(rupiah(bill['status'] == 'PAID' ? bill['total_amount'] : bill['remaining_amount']),
                style: const TextStyle(fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            StatusChip(bill['status']),
          ]),
          const SizedBox(width: 4),
          const Icon(Icons.chevron_right_rounded, size: 20, color: Colors.grey),
        ]),
        onTap: onTap,
      ),
    );
  }
}

class InvoiceDetailScreen extends StatefulWidget {
  final String invoiceId;
  const InvoiceDetailScreen(this.invoiceId, {super.key});

  @override
  State<InvoiceDetailScreen> createState() => _InvoiceDetailScreenState();
}

class _InvoiceDetailScreenState extends State<InvoiceDetailScreen> {
  final _key = GlobalKey<AsyncViewState>();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Detail Tagihan'), actions: [
        IconButton(
          tooltip: 'Unduh invoice PDF',
          icon: const Icon(Icons.picture_as_pdf_outlined),
          onPressed: () => openPrivateFile(context, '/parent/invoices/${widget.invoiceId}/pdf', 'Invoice'),
        ),
      ]),
      body: AsyncView<Map>(
        key: _key,
        load: () async => await api.get('/parent/invoices/${widget.invoiceId}'),
        builder: (context, res, reload) {
          final inv = res['data'] as Map;
          final items = inv['items'] as List? ?? [];
          final payments = inv['payments'] as List? ?? [];
          final pending = payments.any((p) => p['status'] == 'PENDING');
          final canPay = ['UNPAID', 'PARTIAL'].contains(inv['status']) && !pending;
          return ListView(padding: const EdgeInsets.all(12), children: [
            if (canPay) TransferAccountCard(res['payment_account'] as Map?),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(children: [
                  Row(children: [
                    Expanded(child: Text(text(inv['invoice_no']), style: const TextStyle(fontWeight: FontWeight.bold))),
                    StatusChip(inv['status']),
                  ]),
                  const Divider(),
                  InfoRow('Siswa', text(inv['student_name'])),
                  InfoRow('Kelas', text(inv['class_name'])),
                  InfoRow('Paket', text(inv['package_name'])),
                  InfoRow('Periode', periode(inv['period_month'], inv['period_year'])),
                  InfoRow('Jatuh tempo', tanggal(inv['due_date'])),
                  if (inv['note'] != null) InfoRow('Catatan', text(inv['note'])),
                ]),
              ),
            ),
            const SectionTitle('Rincian'),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(children: [
                  for (final it in items) InfoRow(text(it['item_name']), rupiah(it['subtotal'])),
                  if (items.isNotEmpty) const Divider(),
                  InfoRow('Subtotal', rupiah(inv['subtotal'])),
                  if ((inv['discount'] ?? 0) > 0) InfoRow('Diskon', '- ${rupiah(inv['discount'])}'),
                  InfoRow('Total', rupiah(inv['total_amount'])),
                  InfoRow('Dibayar', rupiah(inv['paid_amount'])),
                  InfoRow('Sisa', rupiah(inv['remaining_amount'])),
                ]),
              ),
            ),
            if (payments.isNotEmpty) ...[
              const SectionTitle('Riwayat pembayaran'),
              for (final p in payments)
                Card(
                  child: ListTile(
                    title: Text(rupiah(p['amount'])),
                    subtitle: Text('${text(p['payment_no'])} • ${tanggal(p['payment_date'], withDay: false)}'
                        '${p['reversed'] == true ? '\nDibatalkan admin: ${text(p['reversal_reason'])}' : ''}'
                        '${p['reject_reason'] != null ? '\nDitolak: ${p['reject_reason']}' : ''}'),
                    trailing: StatusChip(p['reversed'] == true ? 'REVERSED' : p['status']),
                  ),
                ),
            ],
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: OutlinedButton.icon(
                style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(44)),
                icon: const Icon(Icons.picture_as_pdf_outlined),
                label: const Text('Unduh invoice PDF'),
                onPressed: () => openPrivateFile(context, '/parent/invoices/${widget.invoiceId}/pdf', 'Invoice ${text(inv['invoice_no'])}'),
              ),
            ),
            if (pending)
              const Padding(
                padding: EdgeInsets.all(12),
                child: Text('Bukti pembayaran sedang diverifikasi admin.', textAlign: TextAlign.center),
              ),
            if (canPay)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                  icon: const Icon(Icons.upload_file),
                  label: const Text('Kirim bukti transfer'),
                  onPressed: () async {
                    final sent = await Navigator.push<bool>(
                        context, MaterialPageRoute(builder: (_) => _PaymentFormScreen(inv, res['payment_account'] as Map?)));
                    if (sent == true) reload();
                  },
                ),
              ),
          ]);
        },
      ),
    );
  }
}

class _PaymentFormScreen extends StatefulWidget {
  final Map invoice;
  final Map? account;
  const _PaymentFormScreen(this.invoice, this.account);

  @override
  State<_PaymentFormScreen> createState() => _PaymentFormScreenState();
}

class _PaymentFormScreenState extends State<_PaymentFormScreen> {
  final _form = GlobalKey<FormState>();
  late final _amount = TextEditingController(text: '${(widget.invoice['remaining_amount'] as num?)?.round() ?? ''}');
  final _channel = TextEditingController();
  final _reference = TextEditingController();
  final _note = TextEditingController();
  DateTime _date = DateTime.now();
  PlatformFile? _proof;
  bool _sending = false;

  Future<void> _pickProof() async {
    final files = await FilePicker.pickFiles(type: FileType.custom, allowedExtensions: ['jpg', 'jpeg', 'png', 'webp', 'pdf']);
    if (files.isEmpty || files.first.path == null) return;
    final file = files.first;
    if (await File(file.path!).length() > 5 * 1024 * 1024) {
      if (mounted) showSnack(context, 'Ukuran bukti transfer maksimal 5 MB.', error: true);
      return;
    }
    setState(() => _proof = file);
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    if (_proof == null) return showSnack(context, 'Bukti transfer wajib diunggah.', error: true);
    setState(() => _sending = true);
    try {
      final res = await api.multipart('/parent/invoices/${widget.invoice['id']}/payments', {
        'amount': _amount.text.replaceAll(RegExp(r'[^0-9]'), ''),
        'payment_date': ymd(_date),
        'payment_channel': _channel.text.trim(),
        if (_reference.text.trim().isNotEmpty) 'reference_no': _reference.text.trim(),
        if (_note.text.trim().isNotEmpty) 'note': _note.text.trim(),
      }, 'proof', _proof!.path!);
      if (!mounted) return;
      showSnack(context, text(res['message'], 'Bukti pembayaran terkirim.'));
      Navigator.pop(context, true);
    } catch (e) {
      if (mounted) {
        showSnack(context, '$e', error: true);
        setState(() => _sending = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Kirim Bukti Transfer')),
      body: Form(
        key: _form,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          TransferAccountCard(widget.account),
          Text('Sisa tagihan: ${rupiah(widget.invoice['remaining_amount'])}', style: const TextStyle(fontWeight: FontWeight.bold)),
          const SizedBox(height: 16),
          TextFormField(
            controller: _amount,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: 'Jumlah dibayar (Rp)'),
            validator: (v) => (int.tryParse(v?.replaceAll(RegExp(r'[^0-9]'), '') ?? '') ?? 0) <= 0 ? 'Jumlah tidak valid' : null,
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _channel,
            decoration: const InputDecoration(labelText: 'Bank / channel', hintText: 'mis. BCA, BRI, DANA'),
            validator: (v) => (v == null || v.trim().isEmpty) ? 'Bank / channel wajib diisi' : null,
          ),
          const SizedBox(height: 12),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.event),
            title: const Text('Tanggal transfer'),
            subtitle: Text(tanggal(ymd(_date))),
            onTap: () async {
              final d = await showDatePicker(
                  context: context, initialDate: _date, firstDate: DateTime(2020), lastDate: DateTime.now());
              if (d != null) setState(() => _date = d);
            },
          ),
          TextFormField(controller: _reference, decoration: const InputDecoration(labelText: 'No. referensi (opsional)')),
          const SizedBox(height: 12),
          TextFormField(controller: _note, maxLines: 2, decoration: const InputDecoration(labelText: 'Catatan (opsional)')),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: _pickProof,
            icon: const Icon(Icons.attach_file),
            label: Text(_proof?.name ?? 'Pilih bukti transfer (JPG/PNG/PDF, maks. 5 MB)'),
          ),
          const SizedBox(height: 24),
          FilledButton(
            onPressed: _sending ? null : _submit,
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
            child: _sending ? const CircularProgressIndicator() : const Text('Kirim'),
          ),
        ]),
      ),
    );
  }
}
