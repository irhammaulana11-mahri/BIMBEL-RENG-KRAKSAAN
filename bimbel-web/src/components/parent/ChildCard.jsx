import { Link } from "react-router-dom";
import { CalendarDays, CheckCircle2, ClipboardList } from "lucide-react";
import { attendanceText } from "@/utils/report";
import { sessionWhen } from "@/utils/dashboard";
import { formatScore } from "@/services/academic/progressReportService";

function Row({ icon: Icon, label, to, children }) {
  return (
    <Link to={to} className="flex items-start gap-3 rounded-xl p-2.5 hover:bg-slate-50">
      <Icon className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
      <span className="min-w-0">
        <span className="block text-[11px] font-bold uppercase text-slate-500">{label}</span>
        <span className="block text-sm font-semibold text-slate-900">{children}</span>
      </span>
    </Link>
  );
}

/** Ringkasan satu anak, agar angka dua anak tidak tercampur. */
export default function ChildCard({ child, attendance, summary, period, today }) {
  const result = summary?.last_result;
  const next = summary?.next_session;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
      <div className="px-2.5 pb-2 border-b border-slate-100">
        <p className="text-lg font-black text-slate-900">{child.name}</p>
        <p className="text-xs text-slate-500">{child.classes.length ? child.classes.map((c) => c.name).join(", ") : "Belum ditempatkan di kelas"}</p>
      </div>
      <div className="pt-2">
        <Row icon={CheckCircle2} label={`Kehadiran ${period}`} to="/parent/grades">
          {attendance.length === 0 ? "Belum ada sesi" : attendance.map((a) => (
            <span key={a.class_name} className="block">{attendance.length > 1 && `${a.class_name}: `}{attendanceText(a)}</span>
          ))}
        </Row>
        <Row icon={ClipboardList} label="Ujian terakhir" to="/parent/exam">
          {!result ? "Belum ada ujian" : result.status === "GRADED"
            ? `${formatScore(result.score)}/${result.total_score} • ${result.exam_title}`
            : `Sedang dinilai • ${result.exam_title}`}
        </Row>
        <Row icon={CalendarDays} label="Les berikutnya" to="/parent/schedule">
          {next ? `${sessionWhen(next, today)} • ${next.subject_name}` : "Belum ada jadwal 7 hari ke depan"}
        </Row>
      </div>
    </div>
  );
}
