import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Clock, AlertTriangle, CheckCircle2, FileCheck2, Wallet } from "lucide-react";
import { getDashboard } from "@/services/admin/dashboardService";
import { SESSION_STATUS } from "@/services/parent/parentService";
import { PAYROLL_STATUS } from "@/services/finance/financeService";
import { getApiErrorMessage } from "@/utils/apiError";
import { formatRupiah, formatDateTimeId } from "@/utils/format";
import { openActions } from "@/utils/dashboard";
import useAuth from "@/hooks/useAuth";
import DashboardHero from "../../components/ui/DashboardHero";
import Panel from "../../components/ui/DashboardPanel";


// Warna batang distribusi paket
const BAR_COLORS = ["bg-blue-500", "bg-emerald-500", "bg-purple-500", "bg-amber-500", "bg-rose-500", "bg-indigo-500"];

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

  const { stats, finance, inbox, month_close: close } = data;
  const actions = openActions(inbox);
  const pendingTotal = actions.reduce((sum, i) => sum + i.count, 0);
  const maxPackage = Math.max(1, ...data.package_distribution.map((p) => p.total));

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
        <DashboardHero title={user?.role?.role_name === "super_admin" ? "Dashboard Super Admin" : "Dashboard Admin"} subtitle={`Ringkasan operasional bimbel periode ${data.period}.`} />

        {/* Pekerjaan tertunda paling atas; yang bernilai nol tidak ditampilkan */}
        <Panel title={`Perlu Tindakan (${pendingTotal})`} tone={pendingTotal > 0 ? "amber" : "emerald"}>
          {actions.length === 0 ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={16} /> Tidak ada yang perlu ditindaklanjuti.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {actions.map((item) => (
                <Link key={item.key} to={item.link} className="flex items-center justify-between gap-3 p-3 rounded-xl text-sm bg-amber-50 hover:bg-amber-100/80 text-amber-900 border border-amber-200/60">
                  <span className="flex items-center gap-2 font-semibold"><AlertTriangle size={14} className="shrink-0" /> {item.label}</span>
                  <span className="flex items-center gap-2 font-black">{item.count} <ArrowRight size={14} /></span>
                </Link>
              ))}
            </div>
          )}
        </Panel>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            ["Siswa aktif", stats.active_students, `${stats.enrolled_students} di kelas`],
            ["Tentor aktif", stats.active_tentors],
            ["Kelas aktif", stats.active_classes],
            ["Sesi bulan ini", stats.sessions_month, `${stats.sessions_done} selesai`],
          ].map(([label, value, desc]) => (
            <div key={label} className="rounded-xl border border-slate-200/80 bg-white px-4 py-3">
              <p className="text-[11px] font-bold uppercase text-slate-500">{label}</p>
              <p className="text-xl font-black text-slate-900">{value} {desc && <span className="text-xs font-semibold text-slate-500">• {desc}</span>}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <Panel title="Sesi Hari Ini" link={{ to: "/admin/schedules", label: "Jadwal" }} tone="blue">
              {data.today_sessions.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">Tidak ada sesi hari ini.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.today_sessions.map((s) => (
                    <div key={s.id} className={`py-3 flex flex-wrap items-center gap-3 border-l-4 pl-3 rounded-r-lg hover:bg-slate-50/70 transition-colors ${s.checked_in ? "border-l-emerald-500" : "border-l-amber-500"}`}>
                      <span className="text-xs font-bold font-mono text-brand-600 bg-brand-50 px-2.5 py-1 rounded-lg flex items-center gap-1"><Clock size={13} /> {s.start_time}-{s.end_time}</span>
                      <div className="flex-1 min-w-[160px]">
                        <p className="text-sm font-bold text-slate-900">{s.subject_name} • {s.class_name}</p>
                        <p className="text-xs text-slate-500">{s.tentor_name || "Tentor belum ditentukan"}{s.checked_in && " • sudah check-in"}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${SESSION_STATUS[s.status]?.className}`}>{SESSION_STATUS[s.status]?.label || s.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <Panel title={`Keuangan ${data.period}`} link={{ to: "/admin/cashflow", label: "Arus kas" }} tone="indigo">
            <dl className="space-y-2 text-sm">
              {[
                ["Kas masuk", finance.income, "text-emerald-700"],
                ["Kas keluar", finance.payroll + finance.expenses, "text-rose-700"],
                ["Arus kas bersih", finance.net, finance.net >= 0 ? "text-emerald-700" : "text-rose-700"],
                [`Piutang (${finance.receivables.count} tagihan)`, finance.receivables.total, "text-slate-900"],
              ].map(([label, value, color]) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt className="text-slate-600">{label}</dt>
                  <dd className={`font-extrabold ${color}`}>{formatRupiah(value)}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <Panel title="Lead Terbaru" link={{ to: "/admin/leads", label: "Semua lead" }} tone="purple">
              {data.recent_leads.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">Belum ada lead.</p>
              ) : (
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
              )}
            </Panel>
          </div>

          <div className="space-y-6">
          <Panel title={`Tutup Buku ${close.previous_period}`} tone="emerald">
            <div className="space-y-3 text-sm">
              <Link to="/admin/rapor" className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:border-brand-200 hover:bg-brand-50/30 transition-colors">
                <span className="flex items-center gap-2 font-semibold text-slate-700"><FileCheck2 size={16} className="text-brand-500" /> <span>Rapor terbit<span className="block text-[11px] font-medium text-slate-500">{close.report_period}</span></span></span>
                <span className={`font-bold ${close.reports_expected > 0 && close.reports_published >= close.reports_expected ? "text-emerald-600" : "text-amber-600"}`}>{close.reports_published}/{close.reports_expected}</span>
              </Link>
              <Link to="/admin/finance" className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:border-brand-200 hover:bg-brand-50/30 transition-colors">
                <span className="flex items-center gap-2 font-semibold text-slate-700"><Wallet size={16} className="text-emerald-500" /> Payroll honor tentor</span>
                {close.payroll_status
                  ? <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${PAYROLL_STATUS[close.payroll_status]?.className}`}>{PAYROLL_STATUS[close.payroll_status]?.label}</span>
                  : <span className="text-xs font-bold text-amber-600">Belum disusun</span>}
              </Link>
              {close.reports_expected > 0 && close.reports_published >= close.reports_expected && close.payroll_status === "PAID" && (
                <p className="text-xs text-emerald-700 flex items-center gap-1"><CheckCircle2 size={14} /> Rapor & honor bulan lalu sudah tuntas.</p>
              )}
            </div>
          </Panel>

          <Panel title="Siswa per Paket" tone="indigo">
            {data.package_distribution.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">Belum ada siswa di kelas.</p>
            ) : (
              <div className="space-y-3">
                {data.package_distribution.map((p) => (
                  <div key={p.name}>
                    <div className="flex justify-between text-xs"><span className="text-slate-600 font-semibold">{p.name}</span><span className="font-bold text-slate-900">{p.total}</span></div>
                    <div className="h-2 bg-slate-100 rounded-full mt-1.5 overflow-hidden"><div className={`h-full rounded-full ${BAR_COLORS[data.package_distribution.indexOf(p) % BAR_COLORS.length]}`} style={{ width: `${p.total / maxPackage * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
          </div>
        </div>
    </div>
  );
}
