// Berkas pendukung pdf.js (dekoder gambar hasil pindaian, font standar, peta karakter) disajikan dari public/pdfjs.
import { cpSync, rmSync } from "node:fs";

rmSync("public/pdfjs", { recursive: true, force: true });
for (const folder of ["wasm", "standard_fonts", "cmaps"]) {
  cpSync(`node_modules/pdfjs-dist/${folder}`, `public/pdfjs/${folder}`, { recursive: true });
}
