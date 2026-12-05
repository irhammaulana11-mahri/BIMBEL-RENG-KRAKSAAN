import { describe, expect, it } from "vitest";
import { activeOnly, durationHint, materialChanges, savedFileLabel, reviewItems, hasContent, jenjangList, levelsOfJenjang, materialErrors, materialTarget, materialTypeKey, subjectOptions, toMaterialForm, toMaterialPayload, toPagination, uploadError } from "./material";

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

describe("toMaterialForm", () => {
  it("baru: isian kosong, urutan diserahkan ke server", () => {
    expect(toMaterialForm(null)).toMatchObject({ title: "", sort_order: "", duration_minutes: "", is_active: true });
  });

  it("ubah: mengambil nilai tersimpan", () => {
    expect(toMaterialForm({ title: "A", sort_order: 3, duration_minutes: null, is_active: false }))
      .toMatchObject({ title: "A", sort_order: "3", duration_minutes: "", is_active: false });
  });
});

describe("materialErrors", () => {
  const form = { ...toMaterialForm(null), title: "Modul" };

  it("mewajibkan judul dan isi sesuai jenis", () => {
    expect(materialErrors(toMaterialForm(null), "DOCUMENT")).toEqual({ title: "Judul materi wajib diisi.", file_path: "Unggah berkas materi." });
    expect(materialErrors(form, "VIDEO")).toEqual({ video_url: "Alamat video wajib diisi." });
    expect(materialErrors(form, "LINK")).toEqual({ external_url: "Tautan wajib diisi." });
  });

  it("menolak alamat selain http dan angka tidak wajar", () => {
    expect(materialErrors({ ...form, external_url: "javascript:alert(1)" }, "LINK").external_url).toBe("Alamat harus diawali http:// atau https://.");
    expect(materialErrors({ ...form, file_path: "materials/a.pdf", sort_order: "0", duration_minutes: "1.5" }, "DOCUMENT"))
      .toEqual({ sort_order: "Isi angka bulat minimal 1.", duration_minutes: "Isi angka bulat minimal 1." });
  });

  it("berkas harus cocok dengan jenis yang dipilih, kecuali berkas tersimpan yang tidak diganti", () => {
    expect(materialErrors({ ...form, file_path: "materials/a.pdf" }, "IMAGE").file_path).toBe("Jenis Gambar memerlukan berkas gambar.");
    expect(materialErrors({ ...form, file_path: "materials/a.png" }, "DOCUMENT").file_path).toBe("Jenis ini memerlukan berkas PDF.");
    expect(materialErrors({ ...form, file_path: "materials/a.docx" }, "DOCUMENT", { file_path: "materials/a.docx" })).toEqual({});
  });
});

describe("toMaterialPayload", () => {
  const form = { ...toMaterialForm(null), title: " Modul ", file_path: "materials/a.pdf", video_url: "https://v", external_url: "https://e" };

  it("materi baru hanya membawa isi milik jenisnya", () => {
    expect(toMaterialPayload(form, "c1", "VIDEO")).toMatchObject({ curriculum_id: "c1", material_type: "VIDEO", title: "Modul", video_url: "https://v", file_path: null, external_url: null, sort_order: null, duration_minutes: null });
    expect(toMaterialPayload(form, "c1", "DOCUMENT")).toMatchObject({ file_path: "materials/a.pdf", video_url: null });
  });

  it("saat diubah, isi lama tidak dibuang", () => {
    expect(toMaterialPayload({ ...form, sort_order: "2" }, "c1", "VIDEO", true)).toMatchObject({ file_path: "materials/a.pdf", sort_order: 2 });
  });
});

describe("uploadError", () => {
  it("menolak format dan ukuran sebelum diunggah", () => {
    expect(uploadError({ name: "a.PDF", size: 10 }, ".pdf")).toBe("");
    expect(uploadError({ name: "a.docx", size: 10 }, ".pdf,.png")).toBe("Format berkas harus PDF, PNG.");
    expect(uploadError({ name: "a.pdf", size: 21 * 1024 * 1024 }, ".pdf")).toBe("Ukuran berkas maksimal 20 MB.");
  });
});

describe("materialTarget", () => {
  it("video dan tautan dibuka di alamatnya, selain itu berkas lewat penampil", () => {
    expect(materialTarget({ material_type: "VIDEO", video_url: "https://v", file_path: "materials/a.pdf" })).toEqual({ url: "https://v" });
    expect(materialTarget({ material_type: "LINK", external_url: "https://e" })).toEqual({ url: "https://e" });
    expect(materialTarget({ material_type: "DOCUMENT", file_path: "materials/a.pdf", external_url: "https://e" })).toEqual({ file: true });
  });

  it("tidak membuka alamat selain http, dan null bila tak ada isi", () => {
    expect(materialTarget({ material_type: "LINK", external_url: "javascript:alert(1)" })).toBeNull();
    expect(materialTarget(null)).toBeNull();
  });
});

describe("pilihan jenjang dan tingkat", () => {
  const levels = [
    { id: 1, education_level: "SMP", display_name: "SMP Kelas 7", is_active: true },
    { id: 2, education_level: "SD", display_name: "SD Kelas 10", is_active: true },
    { id: 3, education_level: "SD", display_name: "SD Kelas 2", is_active: true },
    { id: 4, education_level: "SMA", display_name: "SMA Kelas 10", is_active: false },
    { id: 5, education_level: "TK", display_name: "TK A", is_active: true },
    { id: 6, education_level: "UMUM", display_name: "Umum", is_active: true },
  ];

  it("jenjang berurutan sekolah, hanya yang punya tingkat aktif", () => {
    expect(jenjangList(levels)).toEqual(["TK", "SD", "SMP", "UMUM"]);
  });

  it("tingkat satu jenjang diurutkan menurut angka", () => {
    expect(levelsOfJenjang(levels, "SD").map((l) => l.id)).toEqual([3, 2]);
    expect(levelsOfJenjang(levels, "SMA")).toEqual([]);
  });

  it("activeOnly membuang yang nonaktif saja", () => {
    expect(activeOnly([{ id: 1 }, { id: 2, is_active: false }])).toEqual([{ id: 1 }]);
  });
});

describe("reviewItems", () => {
  const place = { level: "SD Kelas 5", subject: "Matematika", chapter: "Pecahan", type: "Dokumen PDF" };
  const payload = { title: "Modul", description: null, file_path: "materials/abc.pdf", video_url: null, external_url: null, duration_minutes: null, sort_order: null, is_active: true };
  const asMap = (items) => Object.fromEntries(items.map((i) => [i.label, i.value]));

  it("menuliskan tempat, isi, dan nilai otomatis dengan jelas", () => {
    expect(asMap(reviewItems(payload, place, "modul.pdf"))).toEqual({
      Tingkat: "SD Kelas 5", "Mata pelajaran": "Matematika", Bab: "Pecahan", Jenis: "Dokumen PDF", Judul: "Modul",
      Deskripsi: "-", Berkas: "modul.pdf", "Estimasi belajar": "-", Urutan: "Otomatis di akhir", "Tampil ke siswa": "Ya",
    });
  });

  it("menampilkan tautan, dan tidak menulis baris yang tidak diketahui", () => {
    const items = asMap(reviewItems({ ...payload, file_path: null, video_url: "https://v", duration_minutes: 20, sort_order: 2, is_active: false }, { chapter: "Pecahan", type: "Video" }));

    expect(items).toMatchObject({ Tautan: "https://v", "Estimasi belajar": "20 menit", Urutan: "2", "Tampil ke siswa": "Tidak" });
    expect(items).not.toHaveProperty("Tingkat");
    expect(items).not.toHaveProperty("Berkas");
  });

  it("berkas lama tanpa nama asli disebut berkas tersimpan", () => {
    expect(asMap(reviewItems(payload, place)).Berkas).toBe("Berkas tersimpan");
  });
});

describe("durationHint", () => {
  it("mengubah menit menjadi jam agar salah ketik ketahuan", () => {
    expect(durationHint("300")).toBe("= 5 jam");
    expect(durationHint(90)).toBe("= 1 jam 30 menit");
  });

  it("tidak menampilkan apa pun di bawah satu jam atau isian tak sah", () => {
    expect(durationHint("45")).toBe("");
    expect(durationHint("")).toBe("");
    expect(durationHint("abc")).toBe("");
  });
});

describe("savedFileLabel", () => {
  it("menyebut jenis berkas, bukan nama acaknya", () => {
    expect(savedFileLabel("materials/Z99Tz.pdf")).toBe("PDF tersimpan");
    expect(savedFileLabel("materials/Z99Tz.JPG")).toBe("Gambar tersimpan");
    expect(savedFileLabel("/storage/lama.docx")).toBe("Berkas tersimpan");
  });
});

describe("materialChanges", () => {
  const saved = {
    curriculum_id: "c1", material_type: "DOCUMENT", title: "KPK dan FPB", description: null, file_path: "materials/a.pdf",
    video_url: null, external_url: null, duration_minutes: 200, sort_order: 1, is_active: true,
  };
  const same = () => toMaterialPayload(toMaterialForm(saved), "c1", "DOCUMENT", true);

  it("kosong bila tidak ada yang diubah", () => {
    expect(materialChanges(same(), saved)).toEqual([]);
    // Urutan dikosongkan tanpa pindah bab = tetap yang lama
    expect(materialChanges({ ...same(), sort_order: null }, saved)).toEqual([]);
  });

  it("menyebut nilai sebelum dan sesudah", () => {
    expect(materialChanges({ ...same(), title: "KPK", duration_minutes: 300, is_active: false }, saved)).toEqual([
      { label: "Judul", from: "KPK dan FPB", to: "KPK" },
      { label: "Estimasi belajar", from: "200 menit", to: "300 menit" },
      { label: "Tampil ke siswa", from: "Ya", to: "Tidak" },
    ]);
  });

  it("menyebut berkas baru dengan nama aslinya", () => {
    expect(materialChanges({ ...same(), file_path: "materials/b.pdf" }, saved, { fileName: "modul.pdf" })).toEqual([
      { label: "Berkas", from: "Berkas lama (dihapus)", to: "modul.pdf" },
    ]);
  });

  it("menyebut pindah bab beserta urutan barunya", () => {
    const places = { from: "SD 5 › Matematika › Pecahan", to: "SD 5 › Matematika › Bangun Datar" };
    expect(materialChanges({ ...same(), curriculum_id: "c2", sort_order: null }, saved, { places })).toEqual([
      { label: "Bab", from: places.from, to: places.to },
      { label: "Urutan", from: "1", to: "Otomatis di akhir" },
    ]);
  });
});
