import 'dart:convert';

import 'package:bimbel_reng/widgets/notifications.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

// Notifikasi pembayaran punya ikonnya sendiri, tidak semuanya ikon "info" (sama dengan web).

const jenis = [
  'invoice_issued', 'invoice_due_soon', 'invoice_overdue', 'invoice_cancelled',
  'payment_submitted', 'payment_approved', 'payment_recorded', 'payment_rejected', 'payment_reversed',
];

http.Client server() => MockClient((request) async => http.Response(
    jsonEncode({
      'unread': 0,
      'data': [
        for (final k in jenis)
          {'id': k, 'kind': k, 'title': k, 'message': '-', 'details': {}, 'link': null, 'read': true, 'created_at': '-'},
      ],
    }),
    200));

void main() {
  testWidgets('tiap notifikasi pembayaran berikon khusus', (tester) async {
    tester.view.physicalSize = const Size(1080, 6000);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await http.runWithClient(() async {
      await tester.pumpWidget(const MaterialApp(home: NotificationsScreen()));
      await tester.pumpAndSettle();
      expect(find.byType(CircleAvatar), findsNWidgets(jenis.length));
      expect(find.byIcon(Icons.info_outline), findsNothing);
    }, server);
  });
}
