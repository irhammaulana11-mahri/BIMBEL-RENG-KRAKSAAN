import { Inbox, AlertCircle, RefreshCw } from "lucide-react";
import Button from "./Button";

export function EmptyState({ icon: Icon = Inbox, title = "Belum ada data", description, action }) {
  return (
    <div className="py-10 px-4 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <p className="text-sm font-bold text-slate-700">{title}</p>
      {description && <p className="text-xs text-slate-500 mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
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
