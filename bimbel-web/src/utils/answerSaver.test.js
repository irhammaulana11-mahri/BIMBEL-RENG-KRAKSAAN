import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAnswerSaver } from "./answerSaver";

describe("createAnswerSaver", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  // Server tiruan: tiap permintaan diselesaikan manual agar urutannya bisa diatur
  const server = () => {
    const calls = [];
    const save = vi.fn((id, value) => new Promise((resolve, reject) => calls.push({ id, value, resolve, reject })));
    return { calls, save };
  };
  const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

  it("menunda isian teks dan hanya mengirim nilai terakhir", async () => {
    const { calls, save } = server();
    const saver = createAnswerSaver({ save });

    saver.set("q1", "a", 800);
    saver.set("q1", "ab", 800);
    await tick(799);
    expect(save).not.toHaveBeenCalled();

    await tick(1);
    expect(calls.map((c) => c.value)).toEqual(["ab"]);
  });

  it("mengirim satu per satu untuk soal yang sama agar urutan tidak tertukar", async () => {
    const { calls, save } = server();
    const saver = createAnswerSaver({ save });

    saver.set("q1", "A");
    saver.set("q1", "B");
    await tick();
    expect(calls).toHaveLength(1);

    calls[0].resolve();
    await tick();
    expect(calls[1].value).toBe("B");
    calls[1].resolve();
    await tick();
    expect(saver.hasUnsaved()).toBe(false);
  });

  it("mengulang jawaban yang gagal sampai berhasil", async () => {
    const { calls, save } = server();
    const states = [];
    const saver = createAnswerSaver({ save, retryMs: 5000, onState: (id, state) => states.push(state) });

    saver.set("q1", "A");
    await tick();
    calls[0].reject(new Error("offline"));
    await tick();
    expect(saver.hasUnsaved()).toBe(true);

    await tick(5000);
    calls[1].resolve();
    await tick();
    expect(saver.hasUnsaved()).toBe(false);
    expect(states).toEqual(["saving", "error", "saving", "saved"]);
  });

  it("flush mengirim yang tertunda dan melaporkan yang tetap gagal", async () => {
    const save = vi.fn((id) => (id === "q2" ? Promise.reject(new Error("offline")) : Promise.resolve()));
    const saver = createAnswerSaver({ save });

    saver.set("q1", "teks", 800);
    saver.set("q2", "teks", 800);

    await expect(saver.flush()).resolves.toEqual(["q2"]);
    expect(save).toHaveBeenCalledTimes(2);
    saver.dispose();
  });

  it("berhenti mengulang bila server menyatakan ujian sudah ditutup", async () => {
    const save = vi.fn(() => Promise.reject(new Error("tutup")));
    const onClosed = vi.fn();
    const saver = createAnswerSaver({ save, isClosed: (e) => e.message === "tutup", onClosed });

    saver.set("q1", "A");
    await tick(60000);

    expect(save).toHaveBeenCalledTimes(1);
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(saver.hasUnsaved()).toBe(false);
  });

  it("setelah dispose masih mencoba sekali lalu tidak mengulang", async () => {
    const save = vi.fn(() => Promise.reject(new Error("offline")));
    const saver = createAnswerSaver({ save });

    saver.set("q1", "teks", 800);
    saver.dispose();
    await tick(60000);

    expect(save).toHaveBeenCalledTimes(1);
  });
});
