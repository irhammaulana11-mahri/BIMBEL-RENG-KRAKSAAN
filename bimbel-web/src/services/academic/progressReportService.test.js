import { describe, expect, it, vi } from "vitest";
import api from "../../api/axios";
import {
  getRecapDetail, publishSemesterReports, saveSemesterReport,
  getPortalRecaps, getPortalRecapDetail, getPortalSemesterReports, getPortalArchive, getPublishedReport,
} from "./progressReportService";

vi.mock("@/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

describe("layanan rapor admin", () => {
  it("memakai alamat rekap dan rapor semester", () => {
    getRecapDetail({ period: "2026-10" });
    saveSemesterReport({ term: "GANJIL" });
    publishSemesterReports({ term: "GANJIL" });

    expect(api.get).toHaveBeenCalledWith("/admin/progress-reports/recap/detail", { params: { period: "2026-10" } });
    expect(api.put).toHaveBeenCalledWith("/admin/progress-reports/semester/report", { term: "GANJIL" });
    expect(api.post).toHaveBeenCalledWith("/admin/progress-reports/semester/publish", { term: "GANJIL" });
  });
});

describe("layanan rapor orang tua & siswa", () => {
  it("memakai alamat rekap, semester, dan arsip", () => {
    getPortalRecaps("parent", { period: "2026-12" });
    getPortalRecapDetail("student", { period: "2026-12", class_id: "c" });
    getPortalSemesterReports("student");
    getPortalArchive("parent");
    getPublishedReport("parent", "r1");

    expect(api.get).toHaveBeenCalledWith("/parent/progress-reports/recap", { params: { period: "2026-12" } });
    expect(api.get).toHaveBeenCalledWith("/student/progress-reports/recap/detail", { params: { period: "2026-12", class_id: "c" } });
    expect(api.get).toHaveBeenCalledWith("/student/progress-reports/semester");
    expect(api.get).toHaveBeenCalledWith("/parent/progress-reports/archive");
    expect(api.get).toHaveBeenCalledWith("/parent/progress-reports/r1");
  });
});
