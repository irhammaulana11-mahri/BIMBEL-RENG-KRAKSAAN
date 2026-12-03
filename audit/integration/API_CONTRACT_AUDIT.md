# API Contract Cross-Audit

Cocokkan kontrak yang dipakai frontend dengan backend aktual. Jangan mengubah kontrak sepihak.

| Modul | Frontend service/route | Backend route/controller | Method | Payload/response cocok? | Auth/permission cocok? | Status | Bukti |
|---|---|---|---|---|---|---|---|
| Authentication | | | | | | NOT STARTED | |
| Users | | | | | | NOT STARTED | |
| Students | | | | | | NOT STARTED | |
| Parents | | | | | | NOT STARTED | |
| Tutors | | | | | | NOT STARTED | |
| Subjects | | | | | | NOT STARTED | |
| Classes | | | | | | NOT STARTED | |
| Learning Locations | | | | | | NOT STARTED | |
| Schedules | | | | | | NOT STARTED | |
| Mapping | | | | | | NOT STARTED | |

## Hal yang wajib dicocokkan
- Base URL dan path.
- HTTP method.
- Headers dan auth mechanism.
- Field wajib/opsional dan tipe data.
- Format UUID, tanggal, waktu, decimal, boolean.
- Pagination, sorting, filtering.
- Response success dan error.
- HTTP status codes.
- Ownership dan role permissions.
