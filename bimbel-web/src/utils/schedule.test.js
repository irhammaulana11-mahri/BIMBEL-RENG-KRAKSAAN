import { describe, expect, it } from "vitest";
import { addDays, applyPatternTime, classTree, deactivatePatternMessage, deletePatternMessage, formatDay, generateSessions, locationStepReady, patternsReady, periodParams, sessionsKey, sessionsReady, sessionRange, statusInfo, summaryPlace, tentorChoices, toScheduleRow, weekDays, wizardClassForm } from "./schedule";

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

describe("statusInfo", () => {
  it("memberi label Indonesia untuk status sesi dan pola", () => {
    expect(["SCHEDULED", "PREPARING", "IN_PROGRESS", "COMPLETED", "RESCHEDULED", "CANCELLED", "ACTIVE", "INACTIVE"].map((s) => statusInfo(s).label))
      .toEqual(["Terjadwal", "Persiapan", "Berlangsung", "Selesai", "Dipindah", "Dibatalkan", "Aktif", "Nonaktif"]);
  });

  it("tidak gagal untuk status tak dikenal", () => {
    expect(statusInfo("LAIN").label).toBe("LAIN");
  });
});

describe("tanggal", () => {
  it("menulis tanggal Indonesia dan membiarkan nilai bukan tanggal", () => {
    expect(formatDay("2026-12-07")).toBe("Sen, 7 Des 2026");
    expect(formatDay("2026-12-07T00:00:00.000000Z")).toBe("Sen, 7 Des 2026");
    expect(formatDay(1)).toBe("-");
  });

  it("menggeser tanggal melewati bulan", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("menyusun Senin sampai Minggu dari tanggal mana pun", () => {
    const week = weekDays("2027-03-07"); // Minggu
    expect([week[0], week[6], week.length]).toEqual(["2027-03-01", "2027-03-07", 7]);
    expect(weekDays("2027-03-01")[0]).toBe("2027-03-01");
  });

  it("membentuk saringan per periode", () => {
    expect(periodParams("today", "2027-03-03")).toEqual({ date_from: "2027-03-03", date_to: "2027-03-03" });
    expect(periodParams("week", "2027-03-03")).toEqual({ date_from: "2027-03-01", date_to: "2027-03-07" });
    expect(periodParams("upcoming", "2027-03-03")).toEqual({ date_from: "2027-03-03" });
    expect(periodParams("history", "2027-03-03")).toEqual({ date_to: "2027-03-02", order: "desc" });
    expect(periodParams("all", "2027-03-03")).toEqual({});
  });
});

describe("wizardClassForm", () => {
  const cls = {
    id: "c1", class_type: "REGULER", learning_location_id: "l1", scheduled_subject_ids: ["mtk"],
    class_subjects: [
      { subject_id: "mtk", subject_name: "Matematika", tentor_id: "t1", tentor_name: "Budi", meeting_target: 4 },
      { subject_id: "ipa", subject_name: "IPA", tentor_id: "t2", tentor_name: "Sari", meeting_target: 8 },
    ],
  };

  it("hanya memuat mapel yang belum berpola dan mengisi lokasi kelas", () => {
    const form = wizardClassForm(cls);

    expect(form.patterns.map((p) => p.subject_id)).toEqual(["ipa"]);
    expect(form.patterns[0]).toMatchObject({ tentor_id: "t2", meeting_target: 8, day_of_week: "", start_time: "", end_time: "" });
    expect(form).toMatchObject({ class_id: "c1", class_type: "REGULER", location_id: "l1" });
  });

  it("tidak membawa lokasi untuk kelas selain reguler", () => {
    expect(wizardClassForm({ ...cls, class_type: "online" })).toMatchObject({ class_type: "ONLINE", location_id: "" });
  });
});

describe("locationStepReady", () => {
  const form = { class_type: "REGULER", start_date: "2026-12-07", location_id: "l1" };

  it("meminta tanggal mulai yang belum lewat", () => {
    expect(locationStepReady(form, "2026-12-05")).toBe(true);
    expect(locationStepReady({ ...form, start_date: "" }, "2026-12-05")).toBe(false);
    expect(locationStepReady({ ...form, start_date: "2026-12-04" }, "2026-12-05")).toBe(false);
  });

  it("mewajibkan lokasi hanya untuk kelas reguler", () => {
    expect(locationStepReady({ ...form, location_id: "" }, "2026-12-05")).toBe(false);
    expect(locationStepReady({ ...form, location_id: "", class_type: "PRIVATE" }, "2026-12-05")).toBe(true);
  });
});

describe("sessionsReady", () => {
  it("menolak daftar kosong, tanggal kosong, dan tanggal lewat", () => {
    expect(sessionsReady([{ session_date: "2026-12-05" }], "2026-12-05")).toBe(true);
    expect(sessionsReady([], "2026-12-05")).toBe(false);
    expect(sessionsReady([{ session_date: "" }], "2026-12-05")).toBe(false);
    expect(sessionsReady([{ session_date: "2026-12-04" }], "2026-12-05")).toBe(false);
  });
});

describe("deletePatternMessage", () => {
  const master = { subject_name: "IPA", class_name: "5A" };

  it("menyebut sesi mendatang yang hilang dan pemberitahuannya", () => {
    expect(deletePatternMessage(master, 3)).toBe(
      "Pola IPA di 5A beserta seluruh sesinya akan dihapus permanen. 3 sesi mendatang hilang; siswa, orang tua, dan tentor akan diberi tahu.",
    );
  });

  it("tidak menjanjikan notifikasi bila tidak ada sesi mendatang", () => {
    expect(deletePatternMessage(master, 0)).toBe("Pola IPA di 5A beserta seluruh sesinya akan dihapus permanen.");
  });
});

describe("applyPatternTime", () => {
  const pattern = { start_time: "", end_time: "" };

  it("mengisi jam selesai dari durasi kelas", () => {
    expect(applyPatternTime(pattern, "start_time", "15:00", 90)).toEqual({ start_time: "15:00", end_time: "16:30" });
  });

  it("menggeser jam selesai otomatis tetapi tidak menimpa isian tangan", () => {
    expect(applyPatternTime({ start_time: "15:00", end_time: "16:30" }, "start_time", "08:00", 90).end_time).toBe("09:30");
    expect(applyPatternTime({ start_time: "15:00", end_time: "17:00" }, "start_time", "08:00", 90).end_time).toBe("17:00");
  });

  it("membiarkan jam selesai bila durasi tidak ada atau melewati tengah malam", () => {
    expect(applyPatternTime(pattern, "start_time", "15:00", null).end_time).toBe("");
    expect(applyPatternTime(pattern, "start_time", "23:00", 90).end_time).toBe("");
    expect(applyPatternTime(pattern, "day_of_week", "1", 90)).toMatchObject({ day_of_week: "1", end_time: "" });
  });
});

describe("patternsReady", () => {
  const row = { day_of_week: "1", start_time: "15:00", end_time: "16:30", tentor_id: "t1" };

  it("meminta minimal satu pola yang lengkap beserta tentornya", () => {
    expect(patternsReady([row])).toBe(true);
    expect(patternsReady([])).toBe(false);
    expect(patternsReady([{ ...row, tentor_id: null }])).toBe(false);
    expect(patternsReady([{ ...row, end_time: "" }])).toBe(false);
  });
});

describe("tentorChoices", () => {
  const tentors = [{ id: "a", user: { name: "Budi" }, subjects: [{ id: "ipa" }] }, { id: "b", name: "Sari", subjects: [] }];

  it("mendahulukan pengajar mapel itu, atau semua bila tidak ada", () => {
    expect(tentorChoices(tentors, "ipa")).toEqual([{ id: "a", name: "Budi" }]);
    expect(tentorChoices(tentors, "mtk").map((t) => t.name)).toEqual(["Budi", "Sari"]);
  });
});

describe("summaryPlace", () => {
  const locations = [{ id: "l1", location_name: "Cabang Kraksaan" }];

  it("menyebut cabang dan ruang kelas reguler", () => {
    expect(summaryPlace({ class_type: "REGULER", location_id: "l1", room_name: "A1" }, locations)).toBe("Cabang Kraksaan • A1");
    expect(summaryPlace({ class_type: "REGULER", location_id: "", room_name: "" }, locations)).toBe("Lokasi belum diatur");
  });

  it("menjelaskan kelas online dan private", () => {
    expect(summaryPlace({ class_type: "ONLINE", meeting_url: "" }, locations)).toBe("Link belum diisi");
    expect(summaryPlace({ class_type: "PRIVATE" }, locations)).toBe("Rumah siswa");
  });
});

describe("sessionRange", () => {
  it("merangkum tanggal pertama sampai terakhir", () => {
    expect(sessionRange([{ session_date: "2026-12-14" }, { session_date: "2026-12-07" }])).toBe("Sen, 7 Des 2026 – Sen, 14 Des 2026");
    expect(sessionRange([])).toBe("-");
  });
});

describe("classTree", () => {
  const levels = [
    { id: "sd5", education_level: "SD", grade_level: 5, display_name: "SD Kelas 5" },
    { id: "sd4", education_level: "SD", grade_level: 4, display_name: "SD Kelas 4" },
    { id: "smp7", education_level: "SMP", grade_level: 7, display_name: "SMP Kelas 7" },
  ];
  const classes = [
    { id: "a", education_level: "SD", education_level_id: "sd5" },
    { id: "b", education_level: "SD", education_level_id: "sd5" },
    { id: "c", education_level: null, education_level_id: null },
    { id: "d", education_level: "SD", education_level_id: "sd4" },
  ];

  it("mengelompokkan kelas per jenjang lalu tingkat berurutan, tanpa yang kosong", () => {
    const tree = classTree(classes, levels);

    expect(tree.map((j) => [j.name, j.count])).toEqual([["SD", 3], ["Lainnya", 1]]);
    expect(tree[0].levels.map((l) => [l.name, l.classes.length])).toEqual([["SD Kelas 4", 1], ["SD Kelas 5", 2]]);
    expect(tree[1].levels).toEqual([{ id: "none", name: "Tanpa tingkat", classes: [classes[2]] }]);
  });

  it("tetap menampilkan kelas yang tingkatnya tidak ada di data master", () => {
    const tree = classTree([{ id: "d", education_level: "SMA", education_level_id: "x", display_name: "SMA Kelas 10" }], []);

    expect(tree).toEqual([{ name: "SMA", count: 1, levels: [{ id: "x", name: "SMA Kelas 10", classes: [expect.objectContaining({ id: "d" })] }] }]);
  });
});
