import 'dart:async';

/// Antrean simpan jawaban ujian. Satu permintaan per soal pada satu waktu (urutan tidak tertukar), dan jawaban
/// yang gagal terkirim tetap dipegang serta diulang sampai berhasil. Padanan web: utils/answerSaver.js.
class AnswerSaver {
  AnswerSaver({
    required this.save,
    this.isClosed,
    this.onClosed,
    this.onError,
    this.onChange,
    this.retry = const Duration(seconds: 5),
  });

  final Future<dynamic> Function(String id, String? value) save;

  /// Server menolak karena ujian sudah ditutup: antrean dikosongkan dan [onClosed] dipanggil.
  final bool Function(Object error)? isClosed;
  final void Function(Object error)? onClosed;
  final void Function(Object error)? onError;
  final void Function()? onChange;
  final Duration retry;

  final _unsaved = <String, String?>{};
  final _timers = <String, Timer>{};
  final _running = <String, Future<void>>{};
  final _failed = <String>{};
  bool _disposed = false;

  bool get hasUnsaved => _unsaved.isNotEmpty;
  bool saving(String id) => _running.containsKey(id);
  bool failed(String id) => _failed.contains(id);

  void set(String id, String? value, {Duration? delay}) {
    _unsaved[id] = value;
    if (delay == null) {
      _send(id);
    } else {
      _schedule(id, delay);
    }
  }

  /// Kirim semua yang tertunda; mengembalikan id soal yang masih belum tersimpan.
  Future<List<String>> flush() async {
    await Future.wait(_unsaved.keys.toList().map(_send));
    return _unsaved.keys.toList();
  }

  /// Coba kirim sekali lagi, lalu berhenti mengulang.
  Future<void> dispose() async {
    _disposed = true;
    await flush();
  }

  void _stopTimer(String id) => _timers.remove(id)?.cancel();

  void _schedule(String id, Duration delay) {
    _stopTimer(id);
    _timers[id] = Timer(delay, () => _send(id));
  }

  Future<void> _send(String id) {
    _stopTimer(id);
    final current = _running[id];
    if (current != null) return current;
    if (!_unsaved.containsKey(id)) return Future.value();

    final done = Completer<void>();
    _running[id] = done.future;
    _drain(id).whenComplete(() {
      _running.remove(id);
      onChange?.call();
      done.complete();
    });
    return done.future;
  }

  Future<void> _drain(String id) async {
    // Nilai yang berubah selagi dikirim ikut dikirim, kecuali masih diketik (menunggu jedanya)
    while (_unsaved.containsKey(id)) {
      final value = _unsaved[id];
      onChange?.call();
      try {
        await save(id, value);
      } catch (e) {
        if (isClosed?.call(e) ?? false) {
          for (final timer in _timers.values) {
            timer.cancel();
          }
          _timers.clear();
          _unsaved.clear();
          onClosed?.call(e);
          return;
        }
        _failed.add(id);
        onError?.call(e);
        if (!_disposed) _schedule(id, retry);
        return;
      }
      _failed.remove(id);
      if (_unsaved[id] == value) {
        _unsaved.remove(id);
      } else if (_timers.containsKey(id)) {
        return;
      }
    }
  }
}
