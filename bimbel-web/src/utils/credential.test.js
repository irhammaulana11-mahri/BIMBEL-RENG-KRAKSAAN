import { describe, expect, it } from "vitest";
import { credentialText } from "./credential";

describe("credentialText", () => {
  it("menyusun teks login yang siap ditempel", () => {
    expect(credentialText({ email: "siswa@uji.test", password: "Ab3kP9xQ2m" }))
      .toBe("Login Bimbel Reng Kraksaan\nEmail: siswa@uji.test\nPassword: Ab3kP9xQ2m");
  });
});
