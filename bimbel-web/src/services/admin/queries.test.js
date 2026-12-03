import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "../../api/axios";
import { getLeads } from "./leadService";
import { getEducationLevels } from "./subjectService";

vi.mock("../../api/axios", () => ({ default: { get: vi.fn() } }));

beforeEach(() => {
  api.get.mockReset();
  api.get.mockResolvedValue({ data: { data: [] } });
});

describe("parameter yang dikirim ke API", () => {
  it("tidak mengisi tanggal lead bila filternya dikosongkan", async () => {
    await getLeads({ period: "daily", date: "" });
    expect(api.get.mock.calls[0][1].params).toMatchObject({ period: "daily", date: "" });
  });

  it("meneruskan tanggal lead yang dipilih", async () => {
    await getLeads({ period: "monthly", date: "2026-12" });
    expect(api.get.mock.calls[0][1].params).toMatchObject({ period: "monthly", date: "2026-12" });
  });

  it("meminta hanya jenjang aktif dengan parameter yang dibaca server", async () => {
    await getEducationLevels();
    expect(api.get).toHaveBeenCalledWith("/admin/education-levels?status=1&per_page=100");
  });
});
