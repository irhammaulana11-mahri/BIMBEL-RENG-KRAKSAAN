import { AlertTriangle } from "lucide-react";

/** Tombol "N hal perlu tindakan" pada banner. */
export function PendingButton({ count, label = "hal perlu tindakan" }) {
  if (!count) return null;
  return (
    <a href="#perlu-tindakan" className="inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors px-4 py-2 text-sm font-bold backdrop-blur">
      <AlertTriangle size={16} /> {count} {label}
    </a>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="page-card space-y-6 animate-pulse">
      <div className="h-28 rounded-2xl bg-slate-100" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        {[...Array(4)].map((_, i) => <div key={i} className="h-28 rounded-2xl bg-slate-100" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 h-64 rounded-2xl bg-slate-100" />
        <div className="h-64 rounded-2xl bg-slate-100" />
      </div>
    </div>
  );
}

export function DashboardError({ message }) {
  return (
    <div className="page-card">
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-semibold text-rose-700">{message}</div>
    </div>
  );
}
