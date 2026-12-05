import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, AlertTriangle, CheckCircle2, FileCheck2, Wallet } from "lucide-react";
import { getDashboard } from "@/services/admin/dashboardService";
import { SESSION_STATUS } from "@/services/parent/parentService";
import { PAYROLL_STATUS } from "@/services/finance/financeService";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatRupiah, formatDateTimeId, todayDate } from "@/utils/format";
import { actionLabel, openActions, sessionWhen } from "@/utils/dashboard";
import useAuth from "@/hooks/useAuth";
import DashboardHero from "../../components/ui/DashboardHero";
import Trends from "../../components/admin/dashboard/Trends";
import Panel from "../../components/ui/DashboardPanel";


const LEAD_STATUS = {
  NEW: "bg-blue-50 text-blue-700",
  CONTACTED: "bg-amber-50 text-amber-700",
  FOLLOW_UP: "bg-purple-50 text-purple-700",
  REGISTERED: "bg-emerald-50 text-emerald-700",
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDashboard()
      .then(setData)
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat dashboard.")));
  }, []);

  if (error) {
    return (
      <div className="page-card">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-semibold text-rose-700">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page-card space-y-6 animate-pulse">
        <div className="h-28 rounded-2xl bg-slate-100" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 rounded-2xl bg-slate-100" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-64 rounded-2xl bg-slate-100" />
          <div className="h-64 rounded-2xl bg-slate-100" />
        </div>
      </div>
    );
  }

  const { stats, finance, inbox, billing, month_close: close } = data;
  const actions = openActions(inbox);
  const pendingTotal = actions.reduce((sum, i) => sum + i.count, 0);
  const maxPackage = Math.max(1, ...data.package_distribution.map((p) => p.total));
  const reportsDone = close.reports_expected > 0 && close.reports_published >= close.reports_expected;
  const next = data.next_session;

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <DashboardHero
        title={`Selamat datang, ${user?.name || "Admin"}`}
        subtitle={`${stats.active_students} siswa aktif • ${stats.active_tentors} tentor • ${stats.active_classes} kelas • ${stats.sessions_done}/${stats.sessions_month} sesi bulan ini selesai`}
        tone="emerald"
      />

      {/* Hari ini: pekerjaan dulu, perkembangan di bawah */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <Panel title={`Perlu Dikerjakan (${pendingTotal})`} tone={pendingTotal > 0 ? "amber" : "emerald"}>
            {actions.length === 0 ? (
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={16} /> Tidak ada yang perlu dikerjakan.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {actions.map((item) => (
                  <li key={item.key} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.label}</p>
                        <p className="text-xs text-slate-600">Jumlah {item.count}{item.amount ? ` • total ${formatRupiah(item.amount)}` : ""}</p>
                      </div>
                    </div>
                    <Link to={item.link} aria-label={`${actionLabel(item.key)}: ${item.label}`} className="ml-auto px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold">{actionLabel(item.key)}</Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Sesi Hari Ini" link={{ to: "/admin/schedules", label: "Jadwal" }} tone="blue">
            {data.today_sessions.length === 0 ? (
              <p className="text-sm text-slate-600">
                Tidak ada sesi hari ini.
                {next && <> Berikutnya <b className="text-slate-900">{sessionWhen(next, todayDate())}</b> • {next.subject_name} • {next.class_name}{next.tentor_name && ` • ${next.tentor_name}`}</>}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.today_sessions.map((s) => (
                  <div key={s.id} className={`py-3 flex flex-wrap items-center gap-3 border-l-4 pl-3 rounded-r-lg hover:bg-slate-50/70 transition-colors ${s.checked_in ? "border-l-emerald-500" : "border-l-amber-500"}`}>
                    <span className="text-xs font-bold font-mono text-brand-600 bg-brand-50 px-2.5 py-1 rounded-lg flex items-center gap-1"><Clock size={13} /> {s.start_time}-{s.end_time}</span>
                    <div className="flex-1 min-w-[160px]">
                      <p className="text-sm font-bold text-slate-900">{s.subject_name} • {s.class_name}</p>
                      <p className="text-xs text-slate-500">{s.tentor_name || "Tentor belum ditentukan"} • {s.checked_in ? "sudah check-in" : "belum check-in"}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${SESSION_STATUS[s.status]?.className}`}>{SESSION_STATUS[s.status]?.label || s.status}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={`Uang • ${data.period}`} link={{ to: "/admin/finance", label: "Keuangan" }} tone="indigo">
            <dl className="space-y-2 text-sm">
              {[
                ["Masuk", finance.income, "text-emerald-700"],
                ["Keluar", finance.payroll + finance.expenses, "text-rose-700"],
                ["Bersih", finance.net, finance.net >= 0 ? "text-emerald-700" : "text-rose-700"],
                [`Piutang (${finance.receivables.count} tagihan)`, finance.receivables.total, "text-slate-900"],
              ].map(([label, value, color]) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt className="text-slate-600">{label}</dt>
                  <dd className={`font-extrabold ${color}`}>{formatRupiah(value)}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 border-t border-slate-100 pt-3">
              {billing.percentage === null ? (
                <p className="text-xs text-slate-500">Tagihan {data.period} belum dibuat.</p>
              ) : (
                <>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${billing.percentage}%` }} /></div>
                  <p className="mt-1.5 text-xs text-slate-600"><b className="text-slate-900">{billing.percentage}%</b> tagihan {data.period} terbayar ({formatRupiah(billing.paid)} dari {formatRupiah(billing.total)})</p>
                </>
              )}
            </div>
          </Panel>

          <Panel title="Tutup Buku" tone="emerald">
            <div className="space-y-3 text-sm">
              <Link to="/admin/rapor" className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 hover:border-brand-200 hover:bg-brand-50/30">
                <span className="flex items-center gap-2 font-semibold text-slate-700"><FileCheck2 size={16} className="text-brand-500 shrink-0" /> <span>Rapor terbit<span className="block text-[11px] font-medium text-slate-500">{close.report_period}</span></span></span>
                <span className={`font-bold ${reportsDone ? "text-emerald-600" : "text-amber-600"}`}>{close.reports_published}/{close.reports_expected}</span>
              </Link>
              <Link to="/admin/finance?tab=payroll" className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 hover:border-brand-200 hover:bg-brand-50/30">
                <span className="flex items-center gap-2 font-semibold text-slate-700"><Wallet size={16} className="text-emerald-500 shrink-0" /> <span>Honor tentor<span className="block text-[11px] font-medium text-slate-500">{close.previous_period}</span></span></span>
                {close.payroll_status
                  ? <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${PAYROLL_STATUS[close.payroll_status]?.className}`}>{PAYROLL_STATUS[close.payroll_status]?.label}</span>
                  : <span className="text-xs font-bold text-amber-600">Belum disusun</span>}
              </Link>
            </div>
          </Panel>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500">Perkembangan • 6 bulan</h2>
        <Trends finance={finance.trend} students={data.new_students} classes={data.class_attendance} />
      </section>

      {(data.recent_leads.length > 0 || data.package_distribution.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {data.recent_leads.length > 0 && (
            <div className="lg:col-span-2">
              <Panel title="Lead Terbaru" link={{ to: "/admin/leads", label: "Semua lead" }} tone="purple">
                <div className="divide-y divide-slate-100">
                  {data.recent_leads.map((lead) => (
                    <div key={lead.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{lead.student_name} <span className="text-slate-500 font-medium">• ortu {lead.parent_name}</span></p>
                        <p className="text-xs text-slate-500">{lead.education_level}{lead.package_name && ` • ${lead.package_name}`} • {formatDateTimeId(lead.created_at)}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${LEAD_STATUS[lead.status] || "bg-slate-100 text-slate-600"}`}>{lead.status}</span>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          )}
          {data.package_distribution.length > 0 && (
            <Panel title="Siswa per Paket" tone="indigo">
              <div className="space-y-3">
                {data.package_distribution.map((p) => (
                  <div key={p.name}>
                    <div className="flex justify-between text-xs"><span className="text-slate-600 font-semibold">{p.name}</span><span className="font-bold text-slate-900">{p.total}</span></div>
                    <div className="h-2 bg-slate-100 rounded-full mt-1.5 overflow-hidden"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(p.total / maxPackage) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
