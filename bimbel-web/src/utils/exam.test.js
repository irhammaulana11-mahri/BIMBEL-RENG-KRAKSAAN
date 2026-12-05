import { describe, expect, it } from "vitest";
import { activityConfirmMessage, isExamClosed, reviewNotice } from "./exam";

describe("reviewNotice", () => {
  it("menyebut jam buka pembahasan untuk ujian terjadwal", () => {
    expect(reviewNotice({ status: "GRADED", review_locked: true, review_available_at: "2027-03-10 12:00" }))
      .toBe("Kunci dan pembahasan tampil setelah ujian ditutup (10 Mar 2027, 12.00 WIB).");
  });

  it("tanpa jam bila ujian ditutup oleh tentor", () => {
    expect(reviewNotice({ status: "GRADED", review_locked: true, review_available_at: null }))
      .toBe("Kunci dan pembahasan tampil setelah ujian ditutup.");
  });

  it("menunggu penilaian bila essay belum dinilai", () => {
    expect(reviewNotice({ status: "SUBMITTED" }))
      .toBe("Jawaban Anda sudah diterima. Nilai dan pembahasan akan tampil setelah tentor menilai jawaban essay.");
  });

  it("kosong bila pembahasan sudah terbuka", () => {
    expect(reviewNotice({ status: "GRADED", review_locked: false })).toBe("");
  });
});

describe("activityConfirmMessage", () => {
  it("memperingatkan bahwa menutup ujian mengumpulkan jawaban siswa", () => {
    for (const action of ["complete", "cancel"]) {
      expect(activityConfirmMessage({ type: "EXAM" }, action, "menyelesaikan"))
        .toBe("Anda yakin ingin menyelesaikan aktivitas ini? Jawaban siswa yang masih mengerjakan ujian akan langsung dikumpulkan.");
    }
  });

  it("bertanya biasa untuk aktivitas lain", () => {
    expect(activityConfirmMessage({ type: "MATERIAL" }, "complete", "menyelesaikan"))
      .toBe("Anda yakin ingin menyelesaikan aktivitas ini?");
    expect(activityConfirmMessage({ type: "EXAM" }, "start", "memulai"))
      .toBe("Anda yakin ingin memulai aktivitas ini?");
  });
});

describe("isExamClosed", () => {
  const error = (status, message) => ({ response: { status, data: { errors: { answer: [message] } } } });

  it("mengenali penolakan karena ujian sudah dikumpulkan", () => {
    expect(isExamClosed(error(422, "Ujian sudah dikumpulkan."))).toBe(true);
    expect(isExamClosed(error(422, "Waktu ujian sudah habis. Jawaban Anda telah dikumpulkan otomatis."))).toBe(true);
    expect(isExamClosed(error(404, "tidak ada"))).toBe(true);
  });

  it("bukan untuk gangguan jaringan atau isian yang ditolak", () => {
    expect(isExamClosed(new Error("Network Error"))).toBe(false);
    expect(isExamClosed(error(500, "dikumpulkan"))).toBe(false);
    expect(isExamClosed(error(422, "Pilihan jawaban tidak valid."))).toBe(false);
  });
});
