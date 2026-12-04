import { createElement, useState } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { useToast } from "./useToast";

describe("useToast", () => {
  // Halaman memakai fungsi ini sebagai dependensi useEffect; identitas yang berubah = muat ulang tanpa henti
  it("mempertahankan identitas fungsi antar render", () => {
    const renders = [];

    function Probe() {
      const { showSuccess, showError, hideToast } = useToast();
      const [pass, setPass] = useState(0);
      renders[pass] = [showSuccess, showError, hideToast];
      if (pass === 0) setPass(1);
      return null;
    }
    renderToString(createElement(Probe));

    expect(renders).toHaveLength(2);
    renders[0].forEach((fn, i) => expect(renders[1][i]).toBe(fn));
  });
});
