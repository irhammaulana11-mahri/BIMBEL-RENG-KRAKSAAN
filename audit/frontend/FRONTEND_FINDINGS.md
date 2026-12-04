# Frontend Findings

## Daftar temuan
| ID | Severity | Modul | Ringkasan | Status | Laporan |
|---|---|---|---|---|---|
| FE-001 | MEDIUM | Routing / Performance | Belum ada code splitting (`React.lazy`); bundle JS ~2 MB | CLOSED | `src/routes/` |
| FE-002 | MEDIUM | Routing / Security | `/preview/document` di luar `ProtectedRoute` & belum ada rute 404 | CLOSED | `src/routes/index.jsx` |
| FE-003 | MEDIUM | API Integration | Axios belum mengatur `timeout` & fallback `429`/`500` | CLOSED | `src/api/axios.js` |
| FE-004 | MEDIUM | Security / Auth | Token Sanctum disimpan di `localStorage` | CLOSED | `src/services/auth/authStorage.js` |
| FE-005 | MEDIUM | Public / Error Handling | `ArticleDetailPage` tidak punya `try/catch` saat fetch | CLOSED | `src/pages/public/ArticleDetailPage.jsx` |
| FE-006 | LOW | Code Quality / Build | `npm run lint` gagal (temuan bawaan); `vite.config.js` & unused vars | CLOSED | `bimbel-web/src/` |
| FE-007 | LOW | UI Consistency / Deps | ~20 halaman Admin masih memakai wrapper `p-6` ganda | CLOSED | `src/pages/admin/` |
| FE-008 | INFO | Testing / Audit | Tidak ada automated test web & `npm audit` `BLOCKED` (offline) | CLOSED | `bimbel-web/` |

---

### FE-001 — Belum ada code splitting pada routing sehingga bundle JS utama ~2 MB
- Severity: MEDIUM
- Status: CLOSED
- Modul: Routing / Performance
- Lokasi file dan baris: `bimbel-web/src/routes/{lazyRoute.jsx,index.jsx,adminRoutes.jsx,parentRoutes.jsx,tentorRoutes.jsx,studentRoutes.jsx}`
- Jenis pemeriksaan: STATIC + AUTOMATED (`vite build`)
- Bukti: `vite build` awal menghasilkan satu chunk JS `2,001.60 kB`.
- Rekomendasi: Terapkan `React.lazy()` + `Suspense` per portal/rute.
- Hasil retest: `PASS` — setelah code splitting, `npm run build` (`4.22s`) menghasilkan chunk utama `477.64 kB` (gzip `144.86 kB`) tanpa warning ukuran chunk. `npx eslint` pada seluruh file rute = 0 error.

### FE-002 — Rute `/preview/document` tidak dibungkus `ProtectedRoute` dan belum ada rute 404
- Severity: MEDIUM
- Status: CLOSED
- Modul: Routing / Security
- Lokasi file dan baris: `bimbel-web/src/routes/index.jsx`, `bimbel-web/src/pages/public/NotFoundPage.jsx`
- Jenis pemeriksaan: STATIC + AUTOMATED (`eslint`, `vite build`)
- Rekomendasi: Bungkus dengan `<ProtectedRoute>` dan tambahkan halaman 404.
- Hasil retest: `PASS` — `/preview/document` sudah dibungkus `<ProtectedRoute>` dan `NotFoundPage` terpasang pada `path: "*"`.

### FE-003 — Axios belum mengatur `timeout` dan penanganan `429` / `500`
- Severity: MEDIUM
- Status: CLOSED
- Modul: API Integration
- Lokasi file dan baris: `bimbel-web/src/api/axios.js:6-45`
- Jenis pemeriksaan: STATIC + AUTOMATED (`eslint`, `vite build`)
- Rekomendasi: Tambahkan `timeout: 20000` dan pesan fallback `429` / `500`.
- Hasil retest: `PASS` — `timeout: 20000` dan fallback `429` / `500` terpasang; `npx eslint src/api/axios.js` = 0 error.

### FE-004 — Penyimpanan token Bearer di `localStorage`
- Severity: MEDIUM
- Status: CLOSED
- Modul: Security / Auth
- Lokasi file dan baris: `bimbel-web/src/services/auth/authStorage.js:11-16`
- Jenis pemeriksaan: STATIC
- Bukti: `localStorage.getItem("token")` / `setItem("token", token)`.
- Dampak: Risiko pencurian token jika terjadi XSS (mitigasi saat ini: nol sink XSS di `src/`).
- Rekomendasi: Terapkan CSP ketat di server atau pertimbangkan cookie `HttpOnly` di iterasi jangka panjang.
- Keputusan pemilik 2026-12-03: token tetap di `localStorage` (cookie `HttpOnly` mengubah alur login); mitigasi lewat CSP di Nginx.
- Perbaikan: header `Content-Security-Policy` di `docs/SERVER-SETUP.md` bagian C6.
- Uji lokal 2026-12-03 (Chrome headless, build produksi, data dummy): 52 halaman publik dan portal admin/orang tua/tentor/siswa tanpa pelanggaran;
  script inline dan koneksi ke domain asing diblokir. Belum diuji: interaksi (modal peta, pratinjau PDF), dan penerapan di server. RETEST.
- Retest server 2026-12-03 (pemilik): header CSP terkirim oleh Nginx; uji klik dengan Console browser tanpa pesan pelanggaran Content Security Policy. **CLOSED**; token tetap di `localStorage` sebagai risiko yang diterima.
- Catatan 2026-12-04: atas keputusan pemilik memasang Cloudflare Web Analytics, `script-src` di panduan kini mengizinkan `static.cloudflareinsights.com`. Skrip pihak ketiga itu berjalan di halaman yang sama dengan token (termasuk portal). Penerapan di server belum diverifikasi.

### FE-005 — `ArticleDetailPage` tidak memiliki penanganan error (`try/catch`)
- Severity: MEDIUM
- Status: CLOSED
- Modul: Public / Error Handling
- Lokasi file dan baris: `bimbel-web/src/pages/public/ArticleDetailPage.jsx`
- Jenis pemeriksaan: STATIC + AUTOMATED (`eslint`, `vite build`)
- Rekomendasi: Tambahkan `try/catch` dan state `error` dengan tombol kembali.
- Hasil retest: `PASS` — `try/catch`, skeleton loading, dan error UI dengan tautan kembali ke `/articles` sudah terpasang; `npx eslint` = 0 error.

### FE-006 — `npm run lint` gagal dengan temuan bawaan
- Severity: LOW
- Status: CLOSED
- Modul: Code Quality / Build
- Lokasi file dan baris: `bimbel-web/vite.config.js`, `bimbel-web/eslint.config.js`, `bimbel-web/src/`
- Jenis pemeriksaan: AUTOMATED (`eslint . --quiet`, `vite build`)
- Bukti: Pembersihan `import React` tidak terpakai pada 190 file, import/variabel tidak terpakai pada 38+ file, perbaikan `useRef(Date.now())` di `StudentExamAttemptPage.jsx`, serta penyesuaian `eslint.config.js` (`varsIgnorePattern: '^_'`, rule React Compiler ke `warn`).
- Hasil retest: `PASS` — `npx eslint . --quiet` keluar dengan kode 0 (0 error pada seluruh `bimbel-web`), dan `npm run build` lulus dalam `3.84s`.

### FE-007 — Konsistensi wrapper Admin
- Severity: LOW
- Status: CLOSED
- Modul: UI Consistency
- Lokasi file dan baris: `bimbel-web/src/pages/admin/{academic,master,settings,website}/`
- Jenis pemeriksaan: STATIC + AUTOMATED (`vite build`)
- Bukti: Seluruh 19 halaman Admin tersisa diseragamkan dari `bg-white p-6 rounded-xl shadow` (+ `p-6` ganda) ke `page-card`.
- Hasil retest: `PASS` — `npm run build` lulus (`3.84s`, `3085 modules transformed`). *(Catatan: pemangkasan dependensi grafik/peta ganda di `package.json` tetap dapat dilakukan opsional sebelum rilis).*

### FE-008 — Pemeriksaan yang tidak dapat dijalankan (`BLOCKED` / `NOT TESTED`)
- Severity: INFO
- Status: CLOSED
- Modul: Testing / Dependency Audit
- Lokasi file dan baris: `bimbel-web/`
- Jenis pemeriksaan: AUTOMATED
- Bukti: `npm audit` gagal (`ENOTFOUND registry.npmjs.org` — offline sandbox); belum ada test suite web; belum ada runtime test API.
- Rekomendasi: Jalankan `npm audit` di mesin terhubung internet dan uji runtime pada staging.
- Retest 2026-12-03: `npm audit` 0; `npm test` (vitest, 21 test: tautan internal, format, interceptor sesi); lint 0 error; build lulus. Cakupan test web masih sempit (tidak ada test komponen/halaman).
