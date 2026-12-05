import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardCheck, Award, Hourglass, PlayCircle, CheckCircle2 } from "lucide-react";
import useAuth from "@/hooks/useAuth";
import { getStudentExams } from "@/services/exam/examService";
import { getStudentDashboard, getStudentSession } from "@/services/student/learningService";
import { formatPercent, formatScore } from "@/services/academic/progressReportService";
import { formatExamTime } from "@/utils/exam";
import HighlightPanel from "../../components/ui/dashboard/HighlightPanel";
import MaterialItem from "@/components/student/MaterialItem";
import StudentSessionRow from "@/components/student/StudentSessionRow";
import SessionDetailModal from "@/components/shared/agenda/SessionDetailModal";
import DashboardHero from "../../components/ui/DashboardHero";
import PremiumStatCard from "../../components/ui/StatCard";
import Panel from "../../components/ui/DashboardPanel";
import { attendanceText, averagePercent } from "@/utils/report";

export default function StudentDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState({ available: [], upcoming: [], history: [] });
  const [learning, setLearning] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState(null);

  useEffect(() => {
    getStudentExams()
      .then(res => setData(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
    getStudentDashboard()
      .then(res => setLearning(res.data.data))
      .catch(() => {});
  }, []);

  const graded = data.history.filter(r => r.status === "GRADED");
  const average = formatPercent(averagePercent(data.history));
  const waiting = data.history.filter(r => r.status === "SUBMITTED").length;

  const results = graded.slice(0, 5);

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <DashboardHero
        title="Dashboard Siswa"
        subtitle={`Ringkasan belajar ${user?.name || "Anda"}${learning ? ` periode ${learning.attendance.period}` : ""}.${learning?.classes?.length ? ` Kelas: ${learning.classes.map(c => c.name).join(", ")}` : ""}`}
      >
        {data.available.length > 0 && (
          <button onClick={() => navigate("/student/exams")} className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-bold inline-flex items-center gap-2 backdrop-blur">
            <PlayCircle size={16}/> Kerjakan Ujian ({data.available.length})
          </button>
        )}
      </DashboardHero>

      {learning && learning.classes.length === 0 && (
        <p className="text-sm bg-amber-50 text-amber-800 border border-amber-200/70 rounded-xl px-4 py-3">Anda belum ditempatkan di kelas. Hubungi Admin bimbel.</p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
        <PremiumStatCard compact title="Kehadiran" value={learning ? formatPercent(learning.attendance.percentage) : "…"} desc={learning ? attendanceText(learning.attendance) : ""} icon={CheckCircle2} colorClass="text-emerald-700" />
        <PremiumStatCard compact title="Ujian Dikerjakan" value={loading ? "…" : data.history.length} desc="Total ujian online" icon={ClipboardCheck} colorClass="text-blue-700" />
        <PremiumStatCard compact title="Rata-rata Nilai" value={loading ? "…" : average} desc="Ujian yang sudah dinilai" icon={Award} colorClass="text-indigo-700" />
        <PremiumStatCard compact title="Menunggu Nilai" value={loading ? "…" : waiting} desc="Essay dinilai tentor" icon={Hourglass} colorClass="text-amber-700" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2">
          <HighlightPanel
            title="Ujian"
            icon={ClipboardCheck}
            link={{ to: "/student/exams", label: "Semua ujian" }}
            figures={[
              { label: "Sedang dibuka", value: data.available.length, color: data.available.length ? "good" : "plain" },
              { label: "Akan datang", value: data.upcoming.length, color: data.upcoming.length ? "warn" : "plain" },
              { label: "Menunggu nilai", value: waiting },
            ]}
          >
            <ul className="mt-5 divide-y divide-white/10">
              {data.available.map((e) => (
                <li key={e.exam_id + (e.session_activity_id || "")} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{e.title}</p>
                    <p className="text-xs text-slate-400">{e.subject_name} • {e.duration} menit{e.closes_at && ` • tutup ${formatExamTime(e.closes_at)}`}</p>
                  </div>
                  <button onClick={() => navigate("/student/exams")} className="px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold">{e.result_id ? "Lanjutkan" : "Kerjakan"}</button>
                </li>
              ))}
              {data.upcoming.slice(0, 3).map((e) => (
                <li key={e.id} className="py-3">
                  <p className="text-sm font-bold">{e.title}</p>
                  <p className="text-xs text-slate-400">{e.subject_name} • dibuka {formatExamTime(e.opens_at)}</p>
                </li>
              ))}
              {!loading && data.available.length === 0 && data.upcoming.length === 0 && (
                <li className="py-3 text-sm text-slate-300">Tidak ada ujian yang dibuka atau dijadwalkan.</li>
              )}
            </ul>
          </HighlightPanel>
        </div>

        <Panel title="Hasil Terbaru" link={{ to: "/student/exams", label: "Semua" }} tone="purple">
          {results.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">Belum ada nilai.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {results.map(r => (
                <button key={r.id} onClick={() => navigate(`/student/exams/${r.id}`)} className="w-full text-left py-3 px-2 rounded-lg flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">{r.exam_title}</p>
                    <p className="text-[11px] text-slate-500 font-bold uppercase">{r.subject_name}</p>
                  </div>
                  <span className="text-lg font-extrabold text-brand-600 shrink-0">{formatScore(r.score)}<span className="text-xs font-semibold text-slate-400">/{r.total_score}</span></span>
                </button>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {!learning ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
          <div className="lg:col-span-2 h-52 rounded-2xl bg-slate-100" />
          <div className="h-52 rounded-2xl bg-slate-100" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <Panel title="Jadwal Hari Ini & Mendatang" link={{ to: "/student/learning", label: "Semua jadwal" }} tone="blue">
              <div className="space-y-3">
                {learning.today_sessions.length === 0 && learning.upcoming_sessions.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Tidak ada sesi dalam 7 hari ke depan.</p>}
                {[...learning.today_sessions, ...learning.upcoming_sessions].map(s => <StudentSessionRow key={s.id} session={s} showDate onOpen={() => setSelectedSession(s.id)} />)}
              </div>
            </Panel>
          </div>
          <Panel title="Materi Terakhir Dibahas" link={{ to: "/student/materials", label: "Semua materi" }} tone="emerald">
            <div className="divide-y divide-slate-100">
              {learning.recent_materials.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Belum ada materi yang dibahas di kelas.</p>}
              {learning.recent_materials.map(m => <MaterialItem key={m.id} material={m} compact />)}
            </div>
          </Panel>
        </div>
      )}
      <SessionDetailModal fetchSession={getStudentSession} sessionId={selectedSession} onClose={() => setSelectedSession(null)} />
    </div>
  );
}
