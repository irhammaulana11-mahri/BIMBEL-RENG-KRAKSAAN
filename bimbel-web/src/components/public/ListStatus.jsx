import { Loader2 } from "lucide-react";

// Keadaan memuat / gagal / kosong untuk halaman daftar publik. `items` null = masih memuat.
export default function ListStatus({ items, failed, label }) {
  if (failed) {
    return <p className="text-center text-sm font-semibold text-red-600">Gagal memuat {label}. Periksa koneksi lalu muat ulang halaman.</p>;
  }
  if (items === null) {
    return (
      <p className="flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Memuat {label}...
      </p>
    );
  }
  if (items.length === 0) {
    return <p className="text-center text-sm text-slate-500">Belum ada {label}.</p>;
  }
  return null;
}
