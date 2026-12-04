/** Footer tabel berkelompok: seluruh data tampil tanpa halaman, jadi cukup ringkasan jumlah. */
export default function TableSummary({ items }) {
  return (
    <div className="border-t border-slate-200/80 bg-white px-5 sm:px-6 py-4 text-sm text-slate-600">
      Menampilkan{" "}
      {items.map(({ count, label }, index) => (
        <span key={label}>
          {index > 0 && " · "}
          <strong className="text-slate-900">{count}</strong> {label}
        </span>
      ))}
    </div>
  );
}
