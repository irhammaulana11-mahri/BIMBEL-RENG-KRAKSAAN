// Bagian & isian form halaman penuh: 1 kolom di ponsel, 2 di tablet, 3 di layar lebar
export function Section({ icon: Icon, title, children }) {
  return (
    <section className="space-y-4 bg-slate-50/50 p-5 rounded-2xl border border-slate-100">
      <div className="flex items-center gap-2 border-b border-gray-200/60 pb-2.5">
        <Icon className="text-blue-600" size={18} />
        <h3 className="text-xs font-black text-gray-900 uppercase tracking-wider">{title}</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">{children}</div>
    </section>
  );
}

export function Field({ id, label, required, hint, error, className, children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="mt-1">{children}</div>
      {error ? (
        <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>
      )}
    </div>
  );
}
