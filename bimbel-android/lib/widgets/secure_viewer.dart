import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

/// Kanal ke MainActivity: blokir tangkapan layar dan gambar halaman PDF (PdfRenderer bawaan Android).
const secureChannel = MethodChannel('bimbel/secure_viewer');

enum ViewerKind { pdf, image, unsupported }

ViewerKind viewerKind(String? contentType) {
  final type = (contentType ?? '').split(';').first.trim();
  if (type == 'application/pdf') return ViewerKind.pdf;
  if (type.startsWith('image/')) return ViewerKind.image;
  return ViewerKind.unsupported;
}

String watermarkLabel(Map? user) =>
    ['RENG KRAKSAAN', user?['name'], user?['email']].where((v) => v != null && '$v'.isNotEmpty).join(' · ');

/// Materi dibuka di dalam aplikasi: tidak diserahkan ke aplikasi lain, tanpa tombol unduh/bagikan/cetak.
class SecureViewerScreen extends StatefulWidget {
  final String title;
  final String watermark;

  /// Mengunduh berkas: (isi, tipe konten).
  final Future<(Uint8List, String?)> Function() load;

  const SecureViewerScreen({super.key, required this.title, required this.watermark, required this.load});

  @override
  State<SecureViewerScreen> createState() => _SecureViewerScreenState();
}

class _SecureViewerScreenState extends State<SecureViewerScreen> {
  ViewerKind? _kind;
  Uint8List? _bytes;
  int _pages = 0;
  String? _error;

  @override
  void initState() {
    super.initState();
    _invoke('secure', true);
    _open();
  }

  @override
  void dispose() {
    _invoke('pdfClose');
    _invoke('secure', false);
    super.dispose();
  }

  // Perangkat tanpa kanal ini (mis. iOS) tidak boleh membuat layar gagal
  Future<void> _invoke(String method, [Object? args]) async {
    try {
      await secureChannel.invokeMethod(method, args);
    } on MissingPluginException {
      // diabaikan
    } on PlatformException {
      // diabaikan
    }
  }

  Future<void> _open() async {
    try {
      final (bytes, type) = await widget.load();
      final kind = viewerKind(type);
      var pages = 0;
      if (kind == ViewerKind.pdf) pages = await _openPdf(bytes);
      if (!mounted) return;
      setState(() {
        _bytes = bytes;
        _pages = pages;
        _kind = kind;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e is PlatformException ? 'PDF tidak dapat dibaca.' : '$e'.replaceFirst('Exception: ', ''));
    }
  }

  /// PdfRenderer butuh berkas; berkas dihapus begitu terbuka sehingga tidak tertinggal di HP.
  Future<int> _openPdf(Uint8List bytes) async {
    final file = File('${(await getTemporaryDirectory()).path}/materi-${DateTime.now().microsecondsSinceEpoch}.pdf');
    await file.writeAsBytes(bytes, flush: true);
    try {
      return await secureChannel.invokeMethod<int>('pdfOpen', file.path) ?? 0;
    } finally {
      if (await file.exists()) await file.delete();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      backgroundColor: const Color(0xFF0F172A),
      body: _body(),
    );
  }

  Widget _body() {
    if (_error != null) return _message(_error!);
    final width = (MediaQuery.of(context).size.width * MediaQuery.of(context).devicePixelRatio).clamp(0, 1600).toInt();

    return switch (_kind) {
      null => const Center(child: CircularProgressIndicator()),
      ViewerKind.pdf => ListView.separated(
          padding: const EdgeInsets.all(8),
          itemCount: _pages,
          separatorBuilder: (_, _) => const SizedBox(height: 8),
          itemBuilder: (_, i) => _PdfPage(key: ValueKey(i), index: i, width: width, watermark: widget.watermark),
        ),
      ViewerKind.image => InteractiveViewer(
          maxScale: 4,
          child: Center(child: Watermarked(widget.watermark, child: Image.memory(_bytes!))),
        ),
      ViewerKind.unsupported => _message('Format berkas ini tidak dapat ditampilkan. Minta Admin mengunggah versi PDF.'),
    };
  }

  Widget _message(String message) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(message, textAlign: TextAlign.center, style: const TextStyle(color: Colors.white70)),
        ),
      );
}

class _PdfPage extends StatefulWidget {
  final int index;
  final int width;
  final String watermark;
  const _PdfPage({super.key, required this.index, required this.width, required this.watermark});

  @override
  State<_PdfPage> createState() => _PdfPageState();
}

class _PdfPageState extends State<_PdfPage> {
  late final Future<Uint8List?> _png =
      secureChannel.invokeMethod<Uint8List>('pdfPage', {'index': widget.index, 'width': widget.width});

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Uint8List?>(
      future: _png,
      builder: (context, snapshot) {
        if (snapshot.data == null) {
          return AspectRatio(
            aspectRatio: 1 / 1.414,
            child: ColoredBox(
              color: Colors.white,
              child: Center(child: snapshot.hasError ? const Text('Halaman tidak dapat ditampilkan.') : const CircularProgressIndicator()),
            ),
          );
        }
        return InteractiveViewer(maxScale: 4, child: Watermarked(widget.watermark, child: Image.memory(snapshot.data!, fit: BoxFit.fitWidth)));
      },
    );
  }
}

/// Watermark berulang di atas isi; ikut membesar saat diperbesar.
class Watermarked extends StatelessWidget {
  final String label;
  final Widget child;
  const Watermarked(this.label, {super.key, required this.child});

  @override
  Widget build(BuildContext context) => CustomPaint(foregroundPainter: _WatermarkPainter(label), child: child);
}

class _WatermarkPainter extends CustomPainter {
  final String label;
  _WatermarkPainter(this.label);

  @override
  void paint(Canvas canvas, Size size) {
    final painter = TextPainter(
      text: TextSpan(text: label, style: const TextStyle(color: Color(0x2A0F172A), fontSize: 12, fontWeight: FontWeight.bold)),
      textDirection: TextDirection.ltr,
    )..layout();

    canvas.save();
    canvas.clipRect(Offset.zero & size);
    final step = painter.width + 40;
    var row = 0;
    for (var y = 40.0; y < size.height + 100; y += 100, row++) {
      for (var x = row.isOdd ? -step / 2 : 0.0; x < size.width; x += step) {
        canvas.save();
        canvas.translate(x, y);
        canvas.rotate(-0.3);
        painter.paint(canvas, Offset.zero);
        canvas.restore();
      }
    }
    canvas.restore();
    painter.dispose();
  }

  @override
  bool shouldRepaint(_WatermarkPainter old) => old.label != label;
}
