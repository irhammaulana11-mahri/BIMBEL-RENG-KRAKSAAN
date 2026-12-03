# Backend Report 07 — Security & Dependencies

Tanggal: 2026-12-03 · Jenis: **AUTOMATED** (`composer audit --locked`, `npm audit --package-lock-only`, dijalankan atas izin pemilik; hanya nama dan versi
paket yang dikirim ke Packagist/registry npm) dan **STATIC**. Tidak ada dependensi yang diubah (`composer.*`, `package*.json` tidak berubah).
Advisori adalah potret pada tanggal itu.

## Hasil
- Status BE-A06: **WARNING** — advisori Composer sudah ditambal di repo (BE-016, `composer audit` bersih di repo dan di server; CLOSED 2026-12-03); advisori alat pengembangan npm masih ada (BE-017); produksi npm bersih.

## Composer (bimbel-api): 14 advisori, 0 paket ditinggalkan
| Paket | Terpasang | Advisori (severity) | Fitur terdampak dipakai? (static) |
|---|---|---|---|
| laravel/framework | 13.39.0 | CVE-2026-142611 *empty array key validation bypass* (medium); CVE-2026-128083 *Concurrency process output injection* (low) | Validasi array `.*` dipakai 11 kali → **mungkin relevan**; facade `Concurrency` tidak dipakai |
| symfony/http-foundation | 7.4.22 | 5 advisori (severity tidak tercantum): private_ranges trusted proxies, subnet IPv4-mapped, URL host dari klien, path bypass, HEAD vs access_control | `trustProxies` tidak dikonfigurasi; `security.access_control` Symfony tidak dipakai; tidak ada kode yang memakai host dari klien |
| symfony/http-kernel | 7.4.22 | 2 advisori *inline fragments* + header forwarded (1 low) | Fragmen inline tidak dipakai |
| symfony/mailer | 7.4.22 | 2 advisori STARTTLS | Aplikasi tidak mengirim email |
| symfony/routing | 7.4.22 | 3 advisori host placeholder (1 medium) | Tidak ada route ber-domain/host |

Penilaian "tidak dipakai" berasal dari pencarian kode, bukan pembuktian eksploitasi. Detail CVE di luar judulnya tidak diteliti.

**Perbaikan tersedia dan sempit** (simulasi, belum diterapkan):
`composer update --minimal-changes -w laravel/framework symfony/http-foundation:~7.4.24 symfony/http-kernel:~7.4.24 symfony/mailer:~7.4.24 symfony/routing:~7.4.24`
→ 5 paket: laravel 13.45.0, http-foundation/http-kernel 7.4.25, mailer/routing 7.4.24; tanpa kenaikan versi mayor.
**Peringatan:** `composer update` biasa (atau `--with-all-dependencies`) menaikkan Symfony ke 8.x dan Guzzle ke 8.x; hindari tanpa pengujian tersendiri.

**Retest setelah tambalan (2026-12-03):** 5 paket diperbarui di `composer.lock` (`f611efe`), `composer audit` bersih, suite 240/240. Tabel di atas menggambarkan keadaan **sebelum** tambalan.

## npm
| Proyek | Semua dependensi | Hanya produksi (`--omit=dev`) | Isi |
|---|---|---|---|
| bimbel-web | 10 (1 critical, 9 moderate) | **0** | alat lint: eslint, typescript-eslint, minimatch, cross-spawn (critical hanya di Windows) |
| bimbel-api | 6 (2 critical, 4 high) | **0** | alat build bawaan Laravel: vite, concurrently, shell-quote, postcss, nanoid, source-map-js |

Tidak ada yang ikut terkirim ke pengguna; risikonya pada mesin pengembang/build (BE-017). Tersedia perbaikan (`fix: true`) untuk semuanya.

## Pemeriksaan keamanan lain (static)
| Pemeriksaan | Hasil |
|---|---|
| Berkas rahasia terlacak git (`.env`, keystore, key.properties, kunci privat) | 0; tidak pernah ditambahkan di riwayat; `.env` di-ignore |
| Kunci mirip rahasia tertulis di kode (API/web/Android) | 0 |
| Log memuat password/token | 0 pemanggilan |
| `APP_DEBUG` bawaan | `false` |
| CORS | `api/*`, `supports_credentials=false`; origin dari `CORS_ALLOWED_ORIGINS`, **kosong = semua origin** (wajib diisi di produksi; ada di panduan) |
| SQL injection, mass assignment, kebocoran error, upload | lihat laporan 02, 03, 08 (BE-008, BE-A05) |

## NOT TESTED
- Dependensi Android (pub): `flutter pub outdated`/audit tidak dijalankan (belum diizinkan mengirim daftar paket ke pub.dev).
- Eksploitasi advisori; pentest aktif; konfigurasi server nyata (TLS, firewall, izin berkas, versi paket OS).
- Tidak ada pemeriksaan dependensi otomatis berkala (tidak ada CI).
