# Visual UI/UX Review Checklist

Dokumen ini **bukan audit ulang frontend/backend/database**. Gunakan untuk menilai tampilan halaman yang sedang dikerjakan berdasarkan hasil audit terdahulu.

Status: `NOT CHECKED`, `PASS`, `ISSUE`, `BLOCKED`, `NOT APPLICABLE`.

## Visual
- [ ] Hierarki judul dan konten jelas.
- [ ] Typography konsisten dan terbaca.
- [ ] Warna sesuai design system.
- [ ] Spacing dan alignment konsisten.
- [ ] Card, border, radius, dan shadow proporsional.
- [ ] Ikon konsisten.
- [ ] Tidak terlalu ramai atau penuh dekorasi.

## Navigasi dan layout
- [ ] Sidebar/topbar konsisten.
- [ ] Active menu terlihat.
- [ ] Konten memiliki lebar dan jarak yang tepat.
- [ ] Navigasi mobile nyaman digunakan.
- [ ] Menu tetap sesuai role yang ada.

## Dashboard
- [ ] Informasi relevan dengan role.
- [ ] Prioritas informasi mudah dipahami.
- [ ] Quick action berguna.
- [ ] Grafik hanya dipakai jika membantu.
- [ ] Data berasal dari API aktual.

## Table dan form
- [ ] Search/filter/pagination mudah ditemukan.
- [ ] Tabel mudah dipindai.
- [ ] Form memiliki label dan grouping jelas.
- [ ] Validasi mudah dipahami.
- [ ] Tombol utama dan sekunder konsisten.
- [ ] Modal/dialog proporsional.

## Interaction states
- [ ] Loading/disabled state.
- [ ] Empty state.
- [ ] Error state.
- [ ] Success state.
- [ ] Confirmation untuk tindakan penting.
- [ ] Tidak ada tombol tanpa fungsi.

## Responsive
- [ ] 1440px
- [ ] 1366px
- [ ] 768px
- [ ] 390px
- [ ] 360px
- [ ] Tidak ada overflow yang tidak diperlukan.
- [ ] Form, tabel, modal, dan navigasi tetap usable.

## Regression visual dan fungsi
- [ ] Halaman sebelum/sesudah dibandingkan.
- [ ] Interaksi yang terdampak diuji.
- [ ] API contract tidak berubah.
- [ ] Tidak ada fitur lama yang hilang.
- [ ] Hasil build/test dicatat.
