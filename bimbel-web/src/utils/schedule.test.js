import { describe, expect, it } from "vitest";
import { toScheduleRow } from "./schedule";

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
