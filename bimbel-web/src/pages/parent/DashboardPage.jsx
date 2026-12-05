import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  GraduationCap,
  CalendarDays,
  CreditCard,
  CheckCircle2,
  Clock,
  User,
  ClipboardList,
  TrendingUp,
  Hourglass,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import PremiumStatCard from "../../components/ui/StatCard";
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
import { formatRupiah, formatPeriod } from "@/utils/format";
import DashboardHero from "../../components/ui/DashboardHero";
import Panel from "../../components/ui/DashboardPanel";
import { attendanceText } from "@/utils/report";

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

function DashboardSkeleton() {
  return (
    <div className="page-card space-y-6 animate-pulse">
      <div className="h-28 rounded-2xl bg-slate-100" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-100" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="h-56 rounded-2xl bg-slate-100" />
          <div className="h-44 rounded-2xl bg-slate-100" />
        </div>
        <div className="space-y-6">
          <div className="h-48 rounded-2xl bg-slate-100" />
          <div className="h-40 rounded-2xl bg-slate-100" />
        </div>
      </div>
    </div>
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

  if (error) {
    return (
      <div className="page-card">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-semibold text-rose-700">
          {error}
        </div>
      </div>
    );
  }

  if (!data) return <DashboardSkeleton />;

  const { summary } = data;

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <DashboardHero
        title={`Selamat datang, ${data.parent.name}`}
        subtitle="Pantau jadwal, kehadiran, nilai, dan administrasi belajar anak Anda."
        tone="emerald"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <PremiumStatCard
          title="Anak Didik"
          value={`${summary.children_count}`}
          desc={`${summary.active_classes_count} kelas aktif`}
          icon={GraduationCap}
          colorClass="bg-blue-50 text-blue-600"
        />
        <PremiumStatCard
          title="Kehadiran"
          value={formatPercent(summary.attendance_percentage)}
          desc={`Sesi berlangsung ${summary.attendance_period}`}
          icon={CheckCircle2}
          colorClass="bg-emerald-50 text-emerald-600"
        />
        <PremiumStatCard
          title="Tagihan Aktif"
          value={`${summary.open_invoices_count}`}
          desc={
            summary.overdue_count > 0
              ? `${summary.overdue_count} lewat jatuh tempo`
              : "Belum lunas"
          }
          icon={CreditCard}
          colorClass="bg-amber-50 text-amber-600"
        />
        <PremiumStatCard
          title="Sisa Tagihan"
          value={formatRupiah(summary.outstanding)}
          desc="Total belum dibayar"
          icon={AlertTriangle}
          colorClass="bg-purple-50 text-purple-600"
        />
      </div>

      {summary.pending_requests > 0 && (
        <Link
          to="/parent/schedule"
          className="text-sm bg-amber-50 hover:bg-amber-100/70 text-amber-800 border border-amber-200/70 rounded-xl px-4 py-3 flex items-center justify-between gap-2 transition-colors"
        >
          <span className="flex items-center gap-2 font-medium">
            <Hourglass size={16} className="shrink-0" />
            {summary.pending_requests} pengajuan Anda sedang menunggu keputusan
            Admin.
          </span>
          <ArrowRight size={16} className="shrink-0" />
        </Link>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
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

          <Section
            icon={CreditCard}
            color="bg-amber-50 text-amber-600"
            title="Tagihan Aktif"
            link={{ to: "/parent/billing", label: "Bayar & riwayat" }}
          >
            {data.open_invoices.length === 0 ? (
              <div className="text-center py-6 text-emerald-600 font-semibold text-sm">
                <CheckCircle2 className="w-7 h-7 mx-auto mb-2 text-emerald-500" />
                Semua tagihan sudah lunas.
              </div>
            ) : (
              <div className="space-y-3">
                {data.open_invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      inv.is_overdue
                        ? "border-rose-200 bg-rose-50/30"
                        : "border-amber-200/60 bg-amber-50/30"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-mono font-bold text-gray-400">
                        {inv.invoice_no}
                      </span>
                      <h4 className="font-bold text-gray-950 text-sm">
                        {inv.period_month
                          ? `SPP ${formatPeriod(
                              `${inv.period_year}-${String(
                                inv.period_month
                              ).padStart(2, "0")}`
                            )}`
                          : "Tagihan Lainnya"}{" "}
                        • {inv.student_name}
                      </h4>
                      <p
                        className={`text-xs font-medium ${
                          inv.is_overdue ? "text-rose-600" : "text-amber-700"
                        }`}
                      >
                        Jatuh tempo {inv.due_date}
                        {inv.has_pending_payment &&
                          " • bukti sedang diverifikasi"}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <span className="text-lg font-black text-gray-950 font-mono">
                        {formatRupiah(inv.remaining_amount)}
                      </span>
                      {!inv.has_pending_payment && (
                        <Link
                          to="/parent/billing"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold transition-colors shrink-0"
                        >
                          Bayar
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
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

          <Section
            icon={GraduationCap}
            color="bg-blue-50 text-blue-600"
            title="Anak Saya"
            link={{ to: "/parent/profile", label: "Profil" }}
          >
            <div className="space-y-2">
              {data.children.map((c) => (
                <div key={c.id} className="text-sm">
                  <p className="font-bold text-gray-900">{c.name}</p>
                  <p className="text-xs text-gray-500">
                    {c.classes.length
                      ? c.classes.map((k) => k.name).join(", ")
                      : "Belum ditempatkan di kelas"}
                  </p>
                </div>
              ))}
              {data.attendance.length > 0 && (
                <div className="pt-2 space-y-1">
                  {data.attendance.map((a, i) => (
                    <p key={i} className="text-[11px] text-gray-500">
                      {a.student_name} ({a.class_name}), bulan ini: {attendanceText(a)}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
