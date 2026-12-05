import 'dart:convert';

import 'package:bimbel_reng/screens/admin/admin_finance.dart';
import 'package:bimbel_reng/screens/parent/parent_billing.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:intl/date_symbol_data_local.dart';

// Tagihan: rekening tujuan & alasan tolak (orang tua), seluruh tagihan terbuka (admin).

Map<String, dynamic> tagihan(int n) => {
      'id': 'i$n', 'invoice_no': 'INV-$n', 'student_id': 's', 'student_name': 'Siswa $n', 'class_name': 'Kelas 5A',
      'period_month': 12, 'period_year': 2026, 'due_date': '2026-12-10', 'status': 'UNPAID',
      'total_amount': 200000, 'remaining_amount': 200000, 'paid_amount': 0, 'subtotal': 200000, 'discount': 0,
    };

const rekening = {'bank': 'BRI', 'number': '0011-22-333444-55', 'holder': 'Bimbel Uji'};

http.Client server() => MockClient((request) async {
      final path = request.url.path;
      Object body;
      if (path.endsWith('/admin/finance/invoices')) {
        final page = int.parse(request.url.queryParameters['page'] ?? '1');
        body = {'data': [tagihan(page)], 'meta': {'last_page': 2}, 'summary': {'count': 2, 'remaining_amount': 400000}};
      } else if (path.endsWith('/parent/invoices/i1')) {
        body = {
          'data': {
            ...tagihan(1),
            'items': [],
            'payments': [
              {'amount': 200000, 'payment_no': 'PAY-1', 'payment_date': '2026-12-02', 'status': 'REJECTED', 'reject_reason': 'Foto buram', 'reversed': false}
            ],
          },
          'payment_account': rekening,
        };
      } else {
        body = {'data': [tagihan(1)], 'summary': {'outstanding': 200000, 'open_count': 1}, 'payment_account': rekening};
      }
      return http.Response(jsonEncode(body), 200);
    });

Future<void> buka(WidgetTester tester, Widget layar) async {
  tester.view.physicalSize = const Size(1080, 6000);
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(home: Scaffold(body: layar)));
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));

  testWidgets('orang tua melihat rekening tujuan dan alasan bukti ditolak', (tester) async {
    await http.runWithClient(() async {
      await buka(tester, const ParentBillingTab());
      expect(find.text('0011-22-333444-55'), findsOneWidget);

      await tester.tap(find.textContaining('Siswa 1'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Ditolak: Foto buram'), findsOneWidget);
      expect(find.text('0011-22-333444-55'), findsOneWidget);
      expect(find.textContaining('a.n. Bimbel Uji'), findsOneWidget);
    }, server);
  });

  testWidgets('admin melihat tagihan terbuka dari semua halaman', (tester) async {
    await http.runWithClient(() async {
      await buka(tester, const AdminInvoicesTab());
      expect(find.textContaining('Siswa 1'), findsOneWidget);
      expect(find.textContaining('Siswa 2'), findsOneWidget);
    }, server);
  });
}
