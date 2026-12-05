import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Clock,
  User,
  ClipboardList,
  TrendingUp,
  Hourglass,
  Users,
  CheckCircle2,
  Receipt,
  Wallet,
} from "lucide-react";
import ChildCard from "../../components/parent/ChildCard";
import { TrendBadge } from "@/components/report/ReportCardView";
import {
  getParentDashboard,
  SESSION_STATUS,
  ATTENDANCE_LABEL,
  formatSessionDate,
  dateOffset,
} from "@/services/parent/parentService";
import { formatScore, formatPercent } from "@/services/academic/progressReportService";
import { getApiErrorMessage } from "@/utils/apiError";
import { todayDate, formatRupiah, formatDateId } from "@/utils/format";
import { dueNote } from "@/utils/dashboard";
import PremiumStatCard from "../../components/ui/StatCard";
import HighlightPanel from "../../components/ui/dashboard/HighlightPanel";
import ActionList from "../../components/ui/dashboard/ActionList";
import { PendingButton, DashboardSkeleton, DashboardError } from "../../components/ui/dashboard/DashboardFrame";
import DashboardHero from "../../components/ui/DashboardHero";
import Panel from "../../components/ui/DashboardPanel";

function SessionRow({ session, showDate }) {
  return (
    <div className="p-4 rounded-xl border border-slate-200/70 bg-slate-50/60 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 bg-brand-50 text-brand-700 text-[10px] font-bold rounded-md uppercase">
            {session.class_name}
          </span>
          <h4 className="font-bold text-slate-900">{session.subject_name}</h4>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
              SESSION_STATUS[session.status]?.className
            }`}
          >
            {SESSION_STATUS[session.status]?.label}
          </span>
        </div>
        <p className="text-xs font-semibold text-slate-600 flex flex-wrap items-center gap-1.5">
          <User size={14} className="text-slate-400" />
          {session.children.map((c) => (
            <span key={c.id} className="text-slate-900 font-bold">
              {c.name}
              {c.attendance_status && (
                <span
                  className={`ml-1 px-1.5 py-0.5 rounded text-[10px] ${
                    ATTENDANCE_LABEL[c.attendance_status]?.className
                  }`}
                >
                  {ATTENDANCE_LABEL[c.attendance_status]?.label}
                </span>
              )}
            </span>
          ))}
          <span>• {session.tentor_name || "Tentor belum ditentukan"}</span>
        </p>
      </div>
      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
        {showDate && (
          <span className="text-[11px] font-semibold text-slate-500">
            {formatSessionDate(session.session_date, {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
          </span>
        )}
        <span className="flex items-center gap-1.5 text-xs font-bold font-mono text-brand-600 bg-brand-50 px-2.5 py-1 rounded-lg">
          <Clock size={14} /> {session.start_time} - {session.end_time}
        </span>
        <span className="text-[11px] font-semibold text-slate-500">
          {session.class_type === "ONLINE"
            ? "Online"
            : session.room_name || session.location_name || ""}
        </span>
      </div>
    </div>
  );
}

// Kotak isi bergaya panel dashboard admin; warna aksen mengikuti warna ikon lama ("bg-blue-50 text-blue-600" -> blue)
function Section({ color, title, desc, link, children }) {
  const tone = color?.match(/text-([a-z]+)-\d+/)?.[1];
  return (
    <Panel title={title} link={link} tone={tone}>
      {desc && (
        <p className="text-xs text-gray-400 font-medium -mt-2 mb-3">{desc}</p>
      )}
      <div className="space-y-4">{children}</div>
    </Panel>
  );
}

export default function ParentDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getParentDashboard()
      .then((res) => setData(res.data.data))
      .catch((err) =>
        setError(getApiErrorMessage(err, "Gagal memuat dashboard."))
      );
  }, []);

  if (error) return <DashboardError message={error} />;
  if (!data) return <DashboardSkeleton />;

  const { summary } = data;
  const note = dueNote(summary);
  const actions = [
    { key: "overdue", label: "Tagihan lewat jatuh tempo", count: summary.overdue_count, link: "/parent/billing" },
    { key: "proof", label: "Bukti bayar sedang diperiksa", count: summary.pending_proof_count, link: "/parent/billing" },
    { key: "requests", label: "Pengajuan menunggu Admin", count: summary.pending_requests, link: "/parent/schedule?tab=requests" },
  ];
  // Yang masih harus dibayar; tagihan yang buktinya sedang diperiksa tidak perlu tindakan
  const toPay = Math.max(0, summary.open_invoices_count - summary.pending_proof_count);

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <DashboardHero title="Dashboard Orang Tua" subtitle={`Ringkasan belajar anak ${data.parent.name} periode ${summary.attendance_period}.`}>
        <PendingButton count={toPay} label="tagihan perlu dibayar" />
      </DashboardHero>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
        <PremiumStatCard compact title="Anak" value={summary.children_count} desc={`${summary.active_classes_count} kelas diikuti`} icon={Users} colorClass="text-blue-700" />
        <PremiumStatCard compact title="Kehadiran" value={formatPercent(summary.attendance_percentage)} desc={summary.attendance_period} icon={CheckCircle2} colorClass="text-emerald-700" />
        <PremiumStatCard compact title="Tagihan Terbuka" value={summary.open_invoices_count} desc={`${summary.overdue_count} lewat jatuh tempo`} icon={Receipt} colorClass="text-purple-700" />
        <PremiumStatCard compact title="Pengajuan" value={summary.pending_requests} desc="Menunggu keputusan" icon={Hourglass} colorClass="text-amber-700" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2">
          <HighlightPanel
            title="Tagihan & Pembayaran"
            icon={Wallet}
            link={{ to: "/parent/billing", label: "Detail" }}
            figures={[
              { label: "Harus dibayar", value: formatRupiah(summary.outstanding), color: summary.outstanding > 0 ? (summary.overdue_count ? "bad" : "warn") : "good" },
              { label: "Lewat jatuh tempo", value: summary.overdue_count, color: summary.overdue_count ? "bad" : "plain" },
              { label: "Bukti diperiksa", value: summary.pending_proof_count },
            ]}
          >
            <ul className="mt-5 divide-y divide-white/10">
              {data.open_invoices.map((i) => (
                <li key={i.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{i.student_name} • {i.class_name}</p>
                    <p className={`text-xs ${i.is_overdue ? "text-rose-300" : "text-slate-400"}`}>{i.has_pending_payment ? "Bukti sedang diperiksa" : `Jatuh tempo ${formatDateId(i.due_date)}`}</p>
                  </div>
                  <span className="text-sm font-extrabold font-mono">{formatRupiah(i.remaining_amount)}</span>
                </li>
              ))}
            </ul>
            {note ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className={`text-sm font-semibold ${note.overdue ? "text-rose-300" : "text-slate-300"}`}>{note.text}</p>
                <Link to="/parent/billing" className="w-full sm:w-auto text-center px-6 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold">{note.action}</Link>
              </div>
            ) : (
              <p className="mt-4 text-sm text-emerald-300 font-semibold">Tidak ada tagihan yang perlu dibayar.</p>
            )}
          </HighlightPanel>
        </div>
        <ActionList title="Perlu Perhatian" items={actions} />
      </div>

      {data.children.length === 0 ? (
        <p className="text-sm bg-amber-50 text-amber-800 border border-amber-200/70 rounded-xl px-4 py-3">Belum ada anak yang terhubung ke akun ini. Hubungi Admin bimbel.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {data.children.map((child) => (
            <ChildCard
              key={child.id}
              child={child}
              attendance={data.attendance.filter((a) => a.student_id === child.id)}
              summary={data.children_summary.find((c) => c.id === child.id)}
              period={summary.attendance_period}
              today={todayDate()}
            />
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2">
          <Section
            icon={CalendarDays}
            color="bg-blue-50 text-blue-600"
            title="Jadwal Hari Ini"
            desc={formatSessionDate(dateOffset(0))}
            link={{ to: "/parent/schedule", label: "Semua jadwal" }}
          >
            {data.today_sessions.length === 0 ? (
              <div className="text-center py-6 text-gray-400 text-sm">
                <CalendarDays className="w-7 h-7 mx-auto mb-2 text-gray-300" />
                Tidak ada sesi belajar hari ini.
              </div>
            ) : (
              <div className="space-y-3">
                {data.today_sessions.map((s) => (
                  <SessionRow key={s.id} session={s} />
                ))}
              </div>
            )}
            {data.upcoming_sessions.length > 0 && (
              <>
                <p className="text-xs font-bold text-gray-400 uppercase pt-2">
                  7 hari ke depan
                </p>
                <div className="space-y-3">
                  {data.upcoming_sessions.map((s) => (
                    <SessionRow key={s.id} session={s} showDate />
                  ))}
                </div>
              </>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          <Section
            icon={ClipboardList}
            color="bg-purple-50 text-purple-600"
            title="Hasil Ujian Terbaru"
            link={{ to: "/parent/exam", label: "Semua" }}
          >
            {data.recent_results.length === 0 ? (
              <p className="text-center py-4 text-gray-400 italic text-sm">
                Belum ada ujian.
              </p>
            ) : (
              <div className="space-y-3">
                {data.recent_results.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-bold text-gray-900 text-sm">
                        {r.exam_title}
                      </p>
                      <p className="text-xs text-gray-400">
                        {r.student_name} • {r.subject_name}
                      </p>
                    </div>
                    {r.status === "GRADED" ? (
                      <span className="font-black text-gray-900">
                        {formatScore(r.score)}
                        <span className="text-xs text-gray-400 font-semibold">
                          /{r.total_score}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        Dinilai tentor
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section
            icon={TrendingUp}
            color="bg-emerald-50 text-emerald-600"
            title="Rapor Terbaru"
            link={{ to: "/parent/grades?tab=semester", label: "Semua" }}
          >
            {data.latest_reports.length === 0 ? (
              <p className="text-center py-4 text-gray-400 italic text-sm">
                Belum ada rapor terbit.
              </p>
            ) : (
              <div className="space-y-3">
                {data.latest_reports.map((r) => (
                  <div
                    key={r.report_id}
                    className="pb-3 border-b border-gray-100 last:border-0 last:pb-0"
                  >
                    <p className="font-bold text-gray-900 text-sm">
                      {r.period.label} • {r.student.name}
                    </p>
                    <p className="text-xs text-gray-500 flex items-center gap-2 mt-0.5">
                      Hadir {formatPercent(r.attendance_percentage)} • Nilai{" "}
                      {formatScore(r.exam_average)}{" "}
                      <TrendBadge trend={r.exam_trend} />
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
