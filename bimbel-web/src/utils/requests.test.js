import { describe, expect, it } from "vitest";
import { distanceLabel, filterRequests, locationState, requestState, sessionDue, timeAgo } from "./requests";

const NOW = new Date("2027-02-01T08:00:00+07:00");

describe("requestState", () => {
  const base = { status: "PENDING", can_approve: true, proposal_passed: false, conflicts: [] };

  it("menyatakan jadwal kosong bila bisa langsung disetujui", () => {
    expect(requestState(base)).toEqual({ tone: "ok", label: "Jadwal usulan kosong" });
  });

  it("mendahulukan sesi tertutup, lalu jam lewat, lalu bentrok", () => {
    const conflicts = ["Tentor Budi sudah mengajar."];
    expect(requestState({ ...base, can_approve: false, proposal_passed: true, conflicts }).label).toBe("Sesi sudah berlangsung atau selesai");
    expect(requestState({ ...base, proposal_passed: true, conflicts })).toEqual({ tone: "warn", label: "Jam usulan sudah lewat, pilih waktu lain" });
    expect(requestState({ ...base, conflicts })).toEqual({ tone: "danger", label: "Bentrok", details: conflicts });
  });

  it("tidak memberi status pada pengajuan yang sudah diputuskan", () => {
    expect(requestState({ ...base, status: "APPROVED" })).toBeNull();
  });
});

describe("sessionDue", () => {
  it("menghitung hari kalender dan menandai yang kurang dari 24 jam", () => {
    expect(sessionDue("2027-02-01", "15:00", NOW)).toEqual({ label: "Sesi hari ini 15:00", urgent: true });
    expect(sessionDue("2027-02-02", "07:00", NOW)).toEqual({ label: "Sesi besok 07:00", urgent: true });
    expect(sessionDue("2027-02-02", "09:00", NOW)).toEqual({ label: "Sesi besok 09:00", urgent: false });
    expect(sessionDue("2027-02-05", "09:00", NOW)).toEqual({ label: "Sesi 4 hari lagi", urgent: false });
    expect(sessionDue("2027-02-01", "07:00", NOW)).toEqual({ label: "Sesi sudah lewat", urgent: false });
    expect(sessionDue(null, null, NOW)).toBeNull();
  });
});

describe("timeAgo", () => {
  it("membaca waktu server sebagai WIB", () => {
    expect(timeAgo("2027-02-01 08:00", NOW)).toBe("baru saja");
    expect(timeAgo("2027-02-01 07:45", NOW)).toBe("15 menit lalu");
    expect(timeAgo("2027-02-01 05:00", NOW)).toBe("3 jam lalu");
    expect(timeAgo("2027-01-30 08:00", NOW)).toBe("2 hari lalu");
    expect(timeAgo(null, NOW)).toBe("-");
  });
});

describe("filterRequests", () => {
  const items = [
    { id: 1, requester_type: "PARENT", requester_name: "Ibu Rina", student_name: "Ani", session: { class_name: "Kelas 5A", subject_name: "IPA", tentor_name: "Sari" } },
    { id: 2, requester_type: "TENTOR", requester_name: "Budi", student_name: null, session: { class_name: "SMP 1", subject_name: "Matematika", tentor_name: "Budi" } },
    { id: 3, requester_type: "TENTOR", requester_name: "Sari", session: null },
  ];
  it("mencari juga nama tempat yang diusulkan", () => {
    expect(filterRequests([{ id: 9, requester_type: "PARENT", location_name: "Rumah nenek" }], "ALL", "nenek")).toHaveLength(1);
  });

  const ids = (requester, keyword) => filterRequests(items, requester, keyword).map((r) => r.id);

  it("menyaring pengaju dan mencari nama, anak, kelas, atau mapel", () => {
    expect(ids("ALL", "")).toEqual([1, 2, 3]);
    expect(ids("TENTOR", "")).toEqual([2, 3]);
    expect(ids("ALL", "ani")).toEqual([1]);
    expect(ids("ALL", " matematika ")).toEqual([2]);
    expect(ids("ALL", "sari")).toEqual([1, 3]);
    expect(ids("PARENT", "budi")).toEqual([]);
  });
});

describe("locationState", () => {
  const base = { status: "PENDING", can_approve: true, session: { students_count: 1 } };

  it("memperingatkan bila persetujuan memindahkan banyak siswa", () => {
    expect(locationState(base)).toEqual({ tone: "ok", label: "Lokasi bisa disetujui" });
    expect(locationState({ ...base, session: { students_count: 8 } })).toEqual({ tone: "warn", label: "Berlaku untuk seluruh 8 siswa kelas" });
    expect(locationState({ ...base, can_approve: false, session: { students_count: 8 } }).label).toBe("Sesi sudah dimulai atau selesai");
    expect(locationState({ ...base, status: "APPROVED" })).toBeNull();
  });
});

describe("distanceLabel", () => {
  it("memakai meter atau kilometer", () => {
    expect(distanceLabel(320)).toBe("± 320 m dari tempat semula");
    expect(distanceLabel(4230)).toBe("± 4,2 km dari tempat semula");
    expect(distanceLabel(null)).toBeNull();
  });
});
