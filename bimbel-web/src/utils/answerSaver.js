/**
 * Antrean simpan jawaban ujian. Satu permintaan per soal pada satu waktu (urutan tidak tertukar), dan jawaban
 * yang gagal terkirim tetap dipegang serta diulang sampai berhasil.
 *
 * isClosed(error): server menolak karena ujian sudah ditutup; antrean dikosongkan dan onClosed dipanggil.
 */
export function createAnswerSaver({ save, onState = () => {}, onError = () => {}, isClosed = () => false, onClosed = () => {}, retryMs = 5000 }) {
  const unsaved = new Map(); // idSoal -> nilai yang belum dikonfirmasi server
  const timers = new Map(); // idSoal -> penundaan ketik atau jeda ulang
  const running = new Map(); // idSoal -> permintaan yang sedang berjalan
  let disposed = false;

  const stopTimer = (id) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
  };

  const schedule = (id, delay) => {
    stopTimer(id);
    timers.set(id, setTimeout(() => send(id), delay));
  };

  const drain = async (id) => {
    // Nilai yang berubah selagi dikirim ikut dikirim, kecuali masih diketik (menunggu jedanya)
    while (unsaved.has(id)) {
      const value = unsaved.get(id);
      onState(id, "saving");
      try {
        await save(id, value);
      } catch (error) {
        if (isClosed(error)) {
          timers.forEach(clearTimeout);
          timers.clear();
          unsaved.clear();
          onClosed(error);
          return;
        }
        onState(id, "error");
        onError(error);
        if (!disposed) schedule(id, retryMs);
        return;
      }
      if (unsaved.get(id) === value) {
        unsaved.delete(id);
        onState(id, "saved");
      } else if (timers.has(id)) {
        return;
      }
    }
  };

  function send(id) {
    stopTimer(id);
    if (!running.has(id)) {
      if (!unsaved.has(id)) return Promise.resolve();
      running.set(id, drain(id).finally(() => running.delete(id)));
    }
    return running.get(id);
  }

  /** Kirim semua yang tertunda; mengembalikan id soal yang masih belum tersimpan. */
  const flush = async () => {
    await Promise.all([...unsaved.keys()].map(send));
    return [...unsaved.keys()];
  };

  return {
    set(id, value, delay = 0) {
      unsaved.set(id, value);
      if (delay) schedule(id, delay);
      else send(id);
    },
    flush,
    hasUnsaved: () => unsaved.size > 0,
    resume() {
      disposed = false;
    },
    dispose() {
      disposed = true;
      return flush();
    },
  };
}
