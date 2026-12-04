import { describe, expect, it } from "vitest";
import { deactivateMessage, hasPoint, toLocationForm, usageSummary } from "./location";

describe("toLocationForm", () => {
  it("memberi isian awal untuk lokasi baru", () => {
    const form = toLocationForm(null);

    expect(form.code).toMatch(/^LOC\d{3}$/);
    expect(form).toMatchObject({ location_name: "", latitude: "", radius_meter: "100", is_active: true });
  });

  it("mengisi dari data lokasi tanpa mengarang radius yang kosong", () => {
    const form = toLocationForm({ code: "CAB-1", location_name: "Cabang", latitude: 0, longitude: 113.4, radius_meter: null, is_active: false });

    expect(form).toMatchObject({ code: "CAB-1", latitude: "0", longitude: "113.4", radius_meter: "", description: "", is_active: false });
  });
});

describe("hasPoint", () => {
  it("benar hanya bila kedua koordinat terisi, termasuk nol", () => {
    expect(hasPoint({ latitude: 0, longitude: 0 })).toBe(true);
    expect(hasPoint({ latitude: -7.7, longitude: null })).toBe(false);
    expect(hasPoint({ latitude: "", longitude: 113 })).toBe(false);
  });
});

describe("usageSummary", () => {
  it("merangkum kelas dan jadwal aktif", () => {
    expect(usageSummary({ classes_count: 2, active_schedules_count: 3 })).toBe("2 kelas · 3 jadwal aktif");
  });

  it("menyebut belum dipakai bila keduanya nol", () => {
    expect(usageSummary({ classes_count: 0, active_schedules_count: 0 })).toBe("Belum dipakai");
  });

  it("menampilkan '-' bila API belum mengirim angka", () => {
    expect(usageSummary({})).toBe("-");
  });
});

describe("deactivateMessage", () => {
  it("memperingatkan bila lokasi masih dipakai", () => {
    expect(deactivateMessage({ location_name: "Cabang", classes_count: 2, active_schedules_count: 3 })).toBe(
      'Lokasi "Cabang" masih dipakai 2 kelas · 3 jadwal aktif. Jadwal yang sudah ada tidak ikut berubah. Tetap nonaktifkan?'
    );
  });

  it("bertanya biasa bila belum dipakai", () => {
    expect(deactivateMessage({ location_name: "Cabang", classes_count: 0, active_schedules_count: 0 })).toBe(
      'Nonaktifkan lokasi "Cabang"?'
    );
  });
});
