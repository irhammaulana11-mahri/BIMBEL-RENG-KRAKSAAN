import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, ChevronRight, Clock, PlayCircle, ClipboardCheck, XCircle, CalendarCheck, CalendarDays, CalendarRange, CalendarClock, NotebookPen } from "lucide-react";
import { getTentorDashboard } from "@/services/tentor/dashboardService";
import { SESSION_STATUS } from "@/services/parent/parentService";
import { APP_ROUTES } from "../../components/constants/routes";
import PremiumStatCard from "../../components/ui/StatCard";
import DashboardHero from "../../components/ui/DashboardHero";
import Panel from "../../components/ui/DashboardPanel";
import HighlightPanel from "../../components/ui/dashboard/HighlightPanel";
import ActionList from "../../components/ui/dashboard/ActionList";
import { PendingButton, DashboardSkeleton, DashboardError } from "../../components/ui/dashboard/DashboardFrame";
import { formatDateTimeId, todayDate } from "@/utils/format";
import { sessionWhen } from "@/utils/dashboard";

const ACTIVITY_ICON = {
  session: <CalendarCheck size={16} className="text-indigo-500" />,
  grade: <ClipboardCheck size={16} className="text-purple-500" />,
  approved: <CheckCircle2 size={16} className="text-emerald-500" />,
  rejected: <XCircle size={16} className="text-rose-500" />,
};

export default function TentorDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTentorDashboard()
      .then((res) => setData(res.data.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <DashboardSkeleton />;
  if (!data) return <DashboardError message="Gagal memuat dashboard." />;

  const openSession = (session) => {
    if (session.status === "IN_PROGRESS") navigate(APP_ROUTES.TENTOR.WORKSPACE(session.id));
    else navigate("/tentor/schedules");
  };

  const next = data.next_session;
  const following = data.following_session;
  const attention = data.attention_summary;
  const countOf = (key) => attention.find((a) => a.key === key)?.count ?? 0;
  const pendingTotal = attention.reduce((sum, i) => sum + i.count, 0);
  const { summary } = data;
  const nextRow = next && data.today_schedules.find((s) => s.id === next.id);

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <DashboardHero title="Dashboard Tentor" subtitle={`Ringkasan mengajar ${data.tentor_name} hari ini.`}>
        <PendingButton count={pendingTotal} />
      </DashboardHero>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
        <PremiumStatCard compact title="Sesi Hari Ini" value={summary.total} desc={`${summary.completed} selesai • ${summary.upcoming + summary.in_progress} belum`} icon={CalendarDays} colorClass="text-blue-700" />
        <PremiumStatCard compact title="Sesi Minggu Ini" value={summary.week_total} desc="Senin s/d Minggu" icon={CalendarRange} colorClass="text-indigo-700" />
        <PremiumStatCard compact title="Essay Menunggu" value={countOf("essays")} desc="Perlu Anda nilai" icon={ClipboardCheck} colorClass="text-purple-700" />
        <PremiumStatCard compact title="Catatan Rapor" value={countOf("notes")} desc="Belum diisi bulan ini" icon={NotebookPen} colorClass="text-emerald-700" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2">
          <HighlightPanel
            title={next?.status === "IN_PROGRESS" ? "Sesi Sedang Berlangsung" : "Sesi Berikutnya"}
            icon={CalendarClock}
            link={{ to: "/tentor/schedules", label: "Jadwal" }}
            figures={next ? [
              { label: "Jam", value: `${next.start_time}-${next.end_time}`, hint: "Hari ini", color: "good" },
              { label: "Mata Pelajaran", value: next.subject_name, hint: next.class_name },
              { label: "Siswa", value: nextRow?.students_count ?? "-", hint: nextRow ? `Absensi ${nextRow.attendance_filled}/${nextRow.students_count} • ${nextRow.activities_count} aktivitas` : "" },
            ] : following ? [
              { label: "Kapan", value: sessionWhen(following, todayDate()), hint: "Hari ini tidak ada sesi lagi", color: "warn" },
              { label: "Mata Pelajaran", value: following.subject_name },
              { label: "Kelas", value: following.class_name },
            ] : []}
          >
            {next ? (
              <button onClick={() => openSession(next)} className="mt-6 w-full sm:w-auto px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2">
                {next.status === "IN_PROGRESS" ? <>Lanjutkan Sesi <ChevronRight size={18} /></> : <>Buka Jadwal <PlayCircle size={18} /></>}
              </button>
            ) : !following && <p className="text-sm text-slate-300">Belum ada sesi mengajar yang dijadwalkan.</p>}
          </HighlightPanel>
        </div>
        <ActionList items={attention} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2">
          <Panel title="Jadwal Mengajar Hari Ini" link={{ to: "/tentor/schedules", label: "Jadwal" }} tone="blue">
            {data.today_schedules.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">Tidak ada jadwal hari ini.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.today_schedules.map((s) => (
                  <button key={s.id} onClick={() => openSession(s)} className={`w-full text-left py-3 px-3 flex flex-wrap items-center gap-3 border-l-4 rounded-r-xl hover:bg-slate-50/80 transition-colors ${s.status === "COMPLETED" ? "border-l-emerald-500" : s.status === "IN_PROGRESS" ? "border-l-brand-500" : "border-l-amber-500"}`}>
                    <span className="text-xs font-bold font-mono text-brand-600 bg-brand-50 px-2.5 py-1 rounded-lg flex items-center gap-1"><Clock size={13} /> {s.time}-{s.end_time}</span>
                    <div className="flex-1 min-w-[160px]">
                      <p className="text-sm font-bold text-slate-900">{s.subject_name} • {s.class_name}</p>
                      <p className="text-xs text-slate-500">Absensi {s.attendance_filled}/{s.students_count} • {s.activities_count} aktivitas</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${SESSION_STATUS[s.status]?.className}`}>{SESSION_STATUS[s.status]?.label || s.status}</span>
                  </button>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <Panel title="Aktivitas Terakhir" tone="emerald">
          {data.recent_activities.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">Belum ada aktivitas terekam.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recent_activities.map((act, idx) => (
                <div key={idx} className="py-2.5 flex items-start gap-3">
                  <span className="mt-0.5 shrink-0">{ACTIVITY_ICON[act.icon] || <CheckCircle2 size={16} className="text-emerald-500" />}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-700">{act.message}</p>
                    <p className="text-[11px] text-slate-500">{formatDateTimeId(act.at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
