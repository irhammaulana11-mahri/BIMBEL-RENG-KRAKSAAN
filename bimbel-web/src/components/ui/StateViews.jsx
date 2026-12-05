import { Inbox, AlertCircle, RefreshCw } from "lucide-react";
import Button from "./Button";

// Tampilan "tidak ada data" yang sama untuk tabel dan daftar. card: beri bingkai bila tidak berada di dalam kartu.
export function EmptyState({ icon: Icon = Inbox, title = "Belum ada data", description, action, card = false, className = "" }) {
  return (
    <div className={`px-6 py-16 flex flex-col items-center justify-center text-center ${card ? "bg-white border border-gray-200 rounded-2xl shadow-xs" : ""} ${className}`}>
      <div className="rounded-full bg-slate-100 p-4">
        <Icon size={32} className="text-slate-400" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-800">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = "Terjadi kesalahan saat memuat data.", onRetry }) {
  return (
    <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-center flex flex-col items-center">
      <AlertCircle className="w-6 h-6 text-error-600 mb-2" />
      <p className="text-sm font-semibold text-error-700">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-3">
          <RefreshCw className="w-3.5 h-3.5" />
          Coba Lagi
        </Button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 4, cols = 5 }) {
  return (
    <>
      {[...Array(rows)].map((_, rIdx) => (
        <tr key={rIdx} className="animate-pulse">
          {[...Array(cols)].map((__, cIdx) => (
            <td key={cIdx} className="p-4">
              <div className="h-4 rounded-lg bg-slate-100 w-full" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
