# Frontend Audit Scope

## Teknologi yang perlu diverifikasi
- React dan versi.
- Vite dan versi.
- Tailwind CSS dan versi.
- JavaScript/TypeScript.
- Router, state management, HTTP client, form library, UI library.
- Testing/linting tools.

## Inventarisasi
Catat halaman, route, komponen layout, service API, hooks, context/store, dan komponen bersama yang ditemukan.

## Area audit
- Project structure dan maintainability.
- Routing dan role-aware navigation.
- Authentication UI dan lifecycle token/session.
- Semua CRUD dan mapping yang benar-benar tersedia.
- API contract dan error handling.
- Validasi form dan file upload.
- Responsive UI dan accessibility.
- XSS dan kebocoran informasi.
- Performance dan production build.
- Dependency dan konfigurasi environment.

## Batasan
Frontend role guard bukan pengganti authorization backend. Jangan menyimpulkan akses aman hanya karena menu disembunyikan.
