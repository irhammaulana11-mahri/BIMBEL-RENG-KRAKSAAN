import { describe, expect, it, vi } from "vitest";
import api from "../../api/axios";
import { generateRecommendation } from "./progressReportService";

vi.mock("@/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

describe("generateRecommendation", () => {
  it("menunggu sampai 5 menit karena penyusunan AI lama", () => {
    generateRecommendation({ period: "2026-10" });

    expect(api.post).toHaveBeenCalledWith("/admin/progress-reports/ai-recommendation", { period: "2026-10" }, { timeout: 300000 });
  });
});
