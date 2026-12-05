import { describe, expect, it } from "vitest";
import { activityConfirmMessage, reviewNotice } from "./exam";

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
