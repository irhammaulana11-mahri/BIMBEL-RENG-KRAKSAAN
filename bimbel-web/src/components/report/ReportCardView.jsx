import { CheckCircle, TrendingUp, TrendingDown, Minus, MessageSquare, BookOpen, ClipboardList, CalendarRange } from "lucide-react";
import { formatScore, formatPercent, scorePredicate } from "@/services/academic/progressReportService";
import { reportDate, recordedSessions } from "@/utils/report";
import RecommendationView from "./RecommendationView";

export function TrendBadge({ trend }) {
  if (trend === "up") return <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-xs font-bold"><TrendingUp className="w-3 h-3" /> Naik</span>;
  if (trend === "down") return <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 text-rose-700 rounded text-xs font-bold"><TrendingDown className="w-3 h-3" /> Turun</span>;
  if (trend === "flat") return <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs font-bold"><Minus className="w-3 h-3" /> Stabil</span>;
  return <span className="text-xs text-gray-500">-</span>;
}

export function PredicateBadge({ score }) {
  const predicate = scorePredicate(score);
  if (!predicate) return null;
  return <span className={`px-2 py-0.5 rounded text-[11px] font-bold whitespace-nowrap ${predicate.className}`}>{predicate.label}</span>;
}

export function AttendanceBar({ percentage }) {
  const value = percentage ?? 0;
  return (
    <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
      <div className={`h-full ${value >= 80 ? "bg-emerald-500" : value >= 60 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${value}%` }} />
    </div>
  );
}

/** Dua angka utama rapor: kehadiran dan rata-rata nilai. */
export function ReportSummary({ attendance, exam }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="p-4 border border-gray-200 rounded-2xl">
        <p className="text-xs font-bold text-gray-600 uppercase flex items-center gap-1.5"><CheckCircle className="w-4 h-4 text-emerald-600" /> Kehadiran</p>
        <p className="text-3xl font-black text-gray-900 mt-1">{formatPercent(attendance.percentage)}</p>
        <div className="mt-2"><AttendanceBar percentage={attendance.percentage} /></div>
        <p className="text-xs text-gray-600 mt-2">
          Hadir {attendance.hadir} dari {recordedSessions(attendance)} sesi
          {attendance.izin > 0 && ` • Izin ${attendance.izin}`}
          {attendance.sakit > 0 && ` • Sakit ${attendance.sakit}`}
          {attendance.alpa > 0 && ` • Alpa ${attendance.alpa}`}
          {attendance.not_recorded > 0 && ` • Belum dicatat ${attendance.not_recorded}`}
        </p>
      </div>
      <div className="p-4 border border-gray-200 rounded-2xl">
        <p className="text-xs font-bold text-gray-600 uppercase flex items-center gap-1.5"><TrendingUp className="w-4 h-4 text-blue-600" /> Rata-rata Nilai Ujian</p>
        <div className="flex items-center gap-2 mt-1">
          <p className="text-3xl font-black text-gray-900">{formatScore(exam.average)}</p>
          <PredicateBadge score={exam.average} />
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-gray-600">
          <span>{exam.count} ujian dinilai</span>
          {exam.previous_average != null && <span>• bulan lalu {formatScore(exam.previous_average)}</span>}
          {exam.trend && <TrendBadge trend={exam.trend} />}
        </div>
      </div>
    </div>
  );
}

/** Kartu berjudul untuk bagian rapor. */
export function ReportSection({ icon: Icon, title, children }) {
  return (
    <section className="border border-gray-200 rounded-2xl overflow-hidden">
      <h3 className="px-4 py-3 bg-gray-50 border-b border-gray-200 text-sm font-bold text-gray-900 flex items-center gap-1.5"><Icon className="w-4 h-4 text-indigo-600" /> {title}</h3>
      {children}
    </section>
  );
}

/** Satu baris mapel: nama, kehadiran, nilai, predikat; isi tambahan (catatan, materi) di bawahnya. */
export function SubjectRow({ subject, children }) {
  return (
    <div className="px-4 py-3 space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-bold text-gray-900">{subject.subject_name} <span className="text-xs font-normal text-gray-500">{subject.tentor_name || "Tentor belum ditentukan"}</span></p>
        <p className="flex items-center gap-2 text-xs text-gray-600">
          <span>Hadir <b className="text-gray-900">{subject.hadir}/{recordedSessions(subject)}</b></span>
          <span>Nilai <b className="text-gray-900">{formatScore(subject.exam_average)}</b></span>
          <PredicateBadge score={subject.exam_average} />
        </p>
      </div>
      {children}
    </div>
  );
}

export function TutorNote({ label, note }) {
  return (
    <p className="text-sm text-gray-700 whitespace-pre-line">
      {label && <span className="text-xs font-bold text-gray-500">{label}: </span>}
      {note}
    </p>
  );
}

export function ExamTable({ exams, pending = 0 }) {
  return (
    <ReportSection icon={ClipboardList} title="Nilai Ujian & Quiz">
      {pending > 0 && <p className="px-4 pt-3 text-xs font-semibold text-amber-700">{pending} essay menunggu penilaian.</p>}
      {exams.length === 0 ? (
        <p className="p-5 text-center text-sm text-gray-500">Belum ada ujian yang selesai dinilai.</p>
      ) : (
        <div className="overflow-x-auto p-4">
          <table className="ui-table w-full text-xs">
            <thead><tr className="text-gray-500 uppercase"><th className="py-1.5 pr-3 text-left">Tanggal</th><th className="py-1.5 pr-3 text-left">Ujian</th><th className="py-1.5 pr-3 text-right">Skor</th><th className="py-1.5 text-right">Nilai</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {exams.map((e, i) => (
                <tr key={i}>
                  <td className="py-1.5 pr-3 text-gray-600 whitespace-nowrap">{reportDate(e.date)}</td>
                  <td className="py-1.5 pr-3"><span className="font-semibold text-gray-900">{e.title}</span> <span className="text-gray-500">• {e.subject_name}</span></td>
                  <td className="py-1.5 pr-3 text-right text-gray-600">{formatScore(e.raw_score)}/{e.total_score}</td>
                  <td className="py-1.5 text-right font-bold text-gray-900">{formatScore(e.score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ReportSection>
  );
}

/**
 * Isi rapor: rapor semester (draft maupun terbit) dan arsip rapor bulanan lama.
 * Catatan mapel pada semester berupa daftar `notes`, pada arsip bulanan satu `note`.
 */
export default function ReportCardView({ report }) {
  const { attendance, exam, exams = [], subjects = [], months = [], general_note, recommendation } = report;

  return (
    <div className="space-y-4">
      <ReportSummary attendance={attendance} exam={exam} />

      {months.length > 0 && (
        <ReportSection icon={CalendarRange} title="Per Bulan">
          <div className="overflow-x-auto p-4">
            <table className="ui-table w-full text-xs">
              <thead><tr className="text-gray-500 uppercase"><th className="py-1.5 text-left">Bulan</th><th className="py-1.5 text-right">Kehadiran</th><th className="py-1.5 text-right">Nilai</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {months.map((m) => (
                  <tr key={m.label}>
                    <td className="py-1.5 font-semibold text-gray-900">{m.label}</td>
                    <td className="py-1.5 text-right">{formatPercent(m.attendance_percentage)}</td>
                    <td className="py-1.5 text-right">{formatScore(m.exam_average)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ReportSection>
      )}

      <ReportSection icon={BookOpen} title="Perkembangan per Mata Pelajaran">
        {subjects.length === 0 ? (
          <p className="p-5 text-center text-sm text-gray-500">Belum ada sesi, ujian, atau catatan pada periode ini.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {subjects.map((s) => {
              const notes = s.notes ?? (s.note ? [{ note: s.note }] : []);
              return (
                <SubjectRow key={s.subject_id} subject={s}>
                  {notes.length > 0
                    ? notes.map((n, i) => <TutorNote key={i} label={n.period_label} note={n.note} />)
                    : <p className="text-xs text-gray-500">Belum ada catatan tentor.</p>}
                </SubjectRow>
              );
            })}
          </div>
        )}
      </ReportSection>

      <ExamTable exams={exams} />

      <RecommendationView recommendation={recommendation} fromAi={report.recommendation_from_ai === true} />

      {general_note && (
        <ReportSection icon={MessageSquare} title="Catatan Bimbel">
          <p className="p-4 text-sm text-gray-700 whitespace-pre-line">{general_note}</p>
        </ReportSection>
      )}
    </div>
  );
}
