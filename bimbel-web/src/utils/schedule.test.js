import { describe, expect, it } from "vitest";
import { deactivatePatternMessage, generateSessions, sessionsKey, toScheduleRow } from "./schedule";

describe("toScheduleRow", () => {
  const session = {
    id: "a", class_name: "5A", class_type: "reguler", subject_name: "IPA", tentor_name: "Budi", tentor_id: "t1",
    room_name: "A1", location_label: "Cabang • A1", start_time: "15:00", end_time: "16:00", session_date: "2026-12-07", status: "SCHEDULED",
  };

  it("memisahkan label lokasi dari nama ruang yang disunting", () => {
    const row = toScheduleRow(session);
    expect(row.place_label).toBe("Cabang • A1");
    expect(row.room_name).toBe("A1");
    expect(row.tentor_id).toBe("t1");
    expect(row.class_type).toBe("REGULER");
  });

  it("menyusun baris pola dari data bersarang", () => {
    const row = toScheduleRow({
      id: "p", classroom: { name: "5A", class_type: "REGULER" }, subject: { subject_name: "IPA" }, tentor: { tentor_name: "Budi" },
      tentor_id: "t1", location_id: "l1", location: { location_name: "Cabang" }, room_name: null, day_of_week: 0, start_time: "15:00:00", end_time: "16:00:00", is_active: false,
    });
    expect(row).toMatchObject({ class_name: "5A", subject_name: "IPA", tentor_name: "Budi", place_label: "Cabang", day_of_week: 0, session_date: 0, start_time: "15:00", status: "INACTIVE", tentor_id: "t1", location_id: "l1" });
    expect(row.room_name).toBeNull();
  });

  it("menyebut online, rumah siswa, atau belum diatur bila pola tanpa gedung", () => {
    expect(toScheduleRow({ classroom: { class_type: "ONLINE" } }).place_label).toBe("Online");
    expect(toScheduleRow({ classroom: { class_type: "PRIVATE" } }).place_label).toBe("Rumah siswa");
    expect(toScheduleRow({ classroom: { class_type: "REGULER" } }).place_label).toBe("Lokasi belum diatur");
  });
});

const pattern = { subject_id: "s1", subject_name: "IPA", tentor_id: "t1", tentor_name: "Budi", day_of_week: "1", start_time: "15:00", end_time: "16:00", meeting_target: 2 };

describe("generateSessions", () => {
  it("membuat sesi mingguan mulai hari yang cocok pertama, urut tanggal", () => {
    const other = { ...pattern, subject_id: "s2", subject_name: "MTK", day_of_week: 0, meeting_target: 1 };
    const sessions = generateSessions([pattern, other], "2026-12-07"); // Senin

    expect(sessions.map((s) => [s.subject_id, s.session_date, s.meeting_no])).toEqual([
      ["s1", "2026-12-07", 1], ["s2", "2026-12-13", 1], ["s1", "2026-12-14", 2],
    ]);
    expect(sessions[0]).toMatchObject({ id: "s1_1", tentor_id: "t1", start_time: "15:00", end_time: "16:00" });
  });

  it("kosong tanpa tanggal mulai atau hari", () => {
    expect(generateSessions([pattern], "")).toEqual([]);
    expect(generateSessions([{ ...pattern, day_of_week: "" }], "2026-12-07")).toEqual([]);
  });
});

describe("sessionsKey", () => {
  it("berubah bila pola atau tanggal mulai berubah", () => {
    const key = sessionsKey([pattern], "2026-12-07");
    expect(sessionsKey([{ ...pattern }], "2026-12-07")).toBe(key);
    expect(sessionsKey([{ ...pattern, start_time: "16:00" }], "2026-12-07")).not.toBe(key);
    expect(sessionsKey([{ ...pattern, tentor_id: "t2" }], "2026-12-07")).not.toBe(key);
    expect(sessionsKey([pattern], "2026-12-08")).not.toBe(key);
  });
});

describe("deactivatePatternMessage", () => {
  it("menyebut jumlah sesi mendatang yang ikut dibatalkan", () => {
    expect(deactivatePatternMessage({ subject_name: "IPA", class_name: "5A" }, 3)).toBe(
      "Pola IPA di 5A akan dinonaktifkan dan 3 sesi mendatang dibatalkan. Sesi yang dibatalkan tidak kembali saat pola diaktifkan lagi."
    );
  });

  it("menyebut tidak ada sesi yang terdampak", () => {
    expect(deactivatePatternMessage({ subject_name: "IPA", class_name: "5A" }, 0)).toBe(
      "Pola IPA di 5A akan dinonaktifkan. Tidak ada sesi mendatang yang terdampak."
    );
  });
});
