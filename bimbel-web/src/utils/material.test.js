import { describe, expect, it } from "vitest";
import { hasContent, materialTypeKey, subjectOptions, toPagination } from "./material";

describe("hasContent", () => {
  it("benar bila ada berkas atau tautan", () => {
    expect(hasContent({ file_path: "materials/a.pdf" })).toBe(true);
    expect(hasContent({ video_url: "https://y" })).toBe(true);
    expect(hasContent({ external_url: "https://x" })).toBe(true);
    expect(hasContent({ file_path: "", video_url: null })).toBe(false);
  });
});

describe("materialTypeKey", () => {
  it("menyamakan jenis data lama PDF dengan dokumen", () => {
    expect(materialTypeKey("PDF")).toBe("DOCUMENT");
    expect(materialTypeKey("VIDEO")).toBe("VIDEO");
  });
});

describe("subjectOptions", () => {
  it("menggabungkan nama mapel dengan tingkatnya", () => {
    expect(subjectOptions([{ id: 1, name: "IPA", education_level_name: "SD 4" }, { id: 2, name: "TIK" }]))
      .toEqual([{ value: "1", label: "IPA • SD 4" }, { value: "2", label: "TIK" }]);
  });
});

describe("toPagination", () => {
  it("memakai angka halaman dari server", () => {
    expect(toPagination({ current_page: 2, per_page: 25, last_page: 3, total: 60, from: 26, to: 50 }))
      .toEqual({ page: 2, perPage: 25, lastPage: 3, total: 60, from: 26, to: 50 });
  });

  it("aman sebelum data termuat", () => {
    expect(toPagination(null)).toEqual({ page: 1, perPage: 10, lastPage: 1, total: 0, from: 0, to: 0 });
  });
});
