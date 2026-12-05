import RefreshButton from "@/components/ui/RefreshButton";
import MonthField from "@/components/ui/MonthField";

/** Judul halaman jadwal, tab agenda, dan saringan. tabs: [{ value, label, badge? }] */
export default function AgendaHeader({ title, subtitle, tabs, tab, onTab, month, onMonth, onRefresh, loading, children }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-black text-gray-950 tracking-tight">{title}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>
        </div>
        <RefreshButton onClick={onRefresh} loading={loading} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {/* Empat tab tidak muat sebaris di ponsel kecil */}
        <div className={`${tabs.length > 3 ? "grid grid-cols-2 sm:flex" : "flex"} w-full sm:w-auto bg-gray-100 p-1 rounded-xl`} role="tablist">
          {tabs.map((t) => (
            <button key={t.value} type="button" role="tab" aria-selected={tab === t.value} onClick={() => onTab(t.value)}
              className={`flex-1 sm:flex-none whitespace-nowrap px-2.5 sm:px-4 py-2 rounded-lg text-xs font-bold transition-colors ${tab === t.value ? "bg-white text-blue-600 shadow-xs" : "text-gray-500 hover:text-gray-700"}`}>
              {t.label}
              {t.badge > 0 && <span className="ml-1.5 px-1.5 rounded-full bg-amber-100 text-amber-800 text-[10px]">{t.badge}</span>}
            </button>
          ))}
        </div>
        {tab === "month" && <div className="w-full sm:w-44"><MonthField value={month} onChange={onMonth} className="w-full rounded-xl border px-3 py-2 text-sm bg-white" /></div>}
        {children}
      </div>
    </div>
  );
}
