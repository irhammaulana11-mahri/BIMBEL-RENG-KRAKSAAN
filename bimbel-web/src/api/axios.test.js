import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "./axios";
import { triggerLogout } from "../services/auth/authEvents";

vi.mock("../services/auth/authEvents", () => ({ triggerLogout: vi.fn() }));

const store = new Map();
vi.stubGlobal("localStorage", {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
});

// Server tiruan: menjawab dengan status tertentu tanpa jaringan
const answer = (status, data = {}) => (config) =>
  status < 400
    ? Promise.resolve({ status, data, config, headers: {} })
    : Promise.reject(Object.assign(new Error("gagal"), { config, response: { status, data } }));

const call = (status, data) => api.get("/x", { adapter: answer(status, data) });

beforeEach(() => {
  store.clear();
  vi.mocked(triggerLogout).mockClear();
});

describe("axios: sesi dan pesan error", () => {
  it("mengirim token yang tersimpan", async () => {
    store.set("token", "abc");
    const res = await call(200);
    expect(res.config.headers.Authorization).toBe("Bearer abc");
  });

  it.each([401, 419])("%i pada permintaan bertoken mengakhiri sesi", async (status) => {
    store.set("token", "abc");
    await expect(call(status)).rejects.toThrow();
    expect(triggerLogout).toHaveBeenCalledWith("expired");
  });

  it("401 tanpa token (salah password) tidak mengakhiri sesi", async () => {
    await expect(call(401)).rejects.toThrow();
    expect(triggerLogout).not.toHaveBeenCalled();
  });

  it("403 tidak mengeluarkan pengguna", async () => {
    store.set("token", "abc");
    await expect(call(403)).rejects.toThrow();
    expect(triggerLogout).not.toHaveBeenCalled();
  });

  it.each([429, 500])("%i tanpa pesan diberi pesan yang bisa ditampilkan", async (status) => {
    await expect(call(status)).rejects.toMatchObject({ response: { data: { message: expect.any(String) } } });
  });
});
