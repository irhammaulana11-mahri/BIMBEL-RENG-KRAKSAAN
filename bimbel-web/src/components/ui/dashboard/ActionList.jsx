import { Link } from "react-router-dom";
import { AlertTriangle, Inbox } from "lucide-react";
import Panel from "../DashboardPanel";

/** Daftar "Perlu Tindakan" yang sama dengan dashboard admin: yang menunggu disorot, yang nol tetap tertulis. */
export default function ActionList({ items, title = "Perlu Tindakan" }) {
  const total = items.reduce((sum, i) => sum + i.count, 0);

  return (
    <div id="perlu-tindakan">
      <Panel title={`${title} (${total})`} tone="amber">
        <div className="space-y-2">
          {items.map((item) => (
            <Link key={item.key} to={item.link} className={`flex items-center justify-between gap-3 p-2.5 rounded-xl text-sm transition-colors ${item.count > 0 ? "bg-amber-50 hover:bg-amber-100/80 text-amber-900 border border-amber-200/60" : "text-slate-500 hover:bg-slate-50"}`}>
              <span className="flex items-center gap-2 font-semibold">{item.count > 0 ? <AlertTriangle size={14} className="shrink-0" /> : <Inbox size={14} className="shrink-0" />} {item.label}</span>
              <span className="font-bold">{item.count}</span>
            </Link>
          ))}
        </div>
      </Panel>
    </div>
  );
}
