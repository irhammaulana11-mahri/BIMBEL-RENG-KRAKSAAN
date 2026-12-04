import { describe, expect, it } from "vitest";
import { EMPTY_TENTOR, buildTentorPayload, generatePassword, toTentorEditForm } from "./tentor";
import { toFieldErrors } from "./apiError";

describe("EMPTY_TENTOR", () => {
  it("tidak mengisi diam-diam pilihan yang harus diputuskan admin", () => {
    const { gender, education, specialization, email, password, is_active } = EMPTY_TENTOR;

    expect([gender, education, specialization, email, password]).toEqual(["", "", "", "", ""]);
    expect(is_active).toBe(true);
  });
});

describe("buildTentorPayload", () => {
  it("memangkas spasi dan mengirim id mapel", () => {
    const payload = buildTentorPayload({
      ...EMPTY_TENTOR, name: "  Dewi ", email: " d@x.id ", password: " rahasia ", selectedSubjects: [{ id: "s1" }, { id: "s2" }],
    });

    expect(payload).toMatchObject({ name: "Dewi", email: "d@x.id", password: " rahasia ", subject_ids: ["s1", "s2"] });
    expect(payload).not.toHaveProperty("selectedSubjects");
  });
});

describe("toFieldErrors", () => {
  it("mengambil pesan pertama tiap isian dari respons validasi", () => {
    const error = { response: { data: { errors: { email: ["Email sudah dipakai.", "lain"], nik: ["NIK sudah terdaftar."] } } } };

    expect(toFieldErrors(error)).toEqual({ email: "Email sudah dipakai.", nik: "NIK sudah terdaftar." });
  });

  it("kosong bila bukan galat validasi", () => {
    expect(toFieldErrors(new Error("jaringan"))).toEqual({});
  });
});

describe("generatePassword", () => {
  it("membuat 10 karakter tanpa huruf/angka yang mirip, berbeda tiap kali", () => {
    const passwords = Array.from({ length: 50 }, () => generatePassword());

    passwords.forEach((p) => expect(p).toMatch(/^[a-hjkmnp-zA-HJ-NP-Z2-9]{10}$/));
    expect(new Set(passwords).size).toBe(50);
  });
});

describe("toTentorEditForm", () => {
  const tentor = {
    joining_date: "2024-02-01", birth_date: "1995-03-04T00:00:00Z", nik: "3513", gender: "P",
    is_active: true, user: { name: "Nia", email: "n@x.id", phone: "0812", is_active: false },
  };

  it("mengambil data akun dari user dan memotong tanggal", () => {
    expect(toTentorEditForm(tentor)).toMatchObject({
      name: "Nia", email: "n@x.id", phone: "0812", joining_date: "2024-02-01", birth_date: "1995-03-04", is_active: false,
    });
  });

  it("tidak mengisi diam-diam data yang masih kosong", () => {
    const form = toTentorEditForm({});

    expect([form.gender, form.specialization, form.joining_date, form.education]).toEqual(["", "", "", ""]);
    expect(form.is_active).toBe(true);
  });
});
