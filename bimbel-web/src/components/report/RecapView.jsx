import { BookOpen } from "lucide-react";
import { ReportSummary, ReportSection, SubjectRow, TutorNote, ExamTable } from "./ReportCardView";
import { reportDate } from "@/utils/report";
import { STATUS_TEXT, statusTone } from "@/utils/attendance";

/** Rekap pembelajaran satu bulan: kehadiran, materi tiap pertemuan, nilai, dan catatan tentor. */
export default function RecapView({ recap }) {
  const { attendance, exam, exams = [], subjects = [], pending_exams = 0, provisional } = recap;

  return (
    <div className="space-y-4">
      {provisional && <p className="text-xs bg-amber-50 text-amber-800 border border-amber-100 rounded-xl px-3 py-2">Sementara: bulan ini masih berjalan, angkanya masih bisa berubah.</p>}
      <ReportSummary attendance={attendance} exam={exam} />

      <ReportSection icon={BookOpen} title="Pembelajaran per Mata Pelajaran">
        {subjects.length === 0 ? (
          <p className="p-5 text-center text-sm text-gray-500">Belum ada sesi, ujian, atau catatan pada bulan ini.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {subjects.map((s) => (
              <SubjectRow key={s.subject_id} subject={s}>
                {s.meetings.length > 0 && (
                  <ul className="space-y-1">
                    {s.meetings.map((m, i) => (
                      <li key={i} className="flex flex-wrap items-baseline gap-x-2 text-xs text-gray-700">
                        <span className="w-24 shrink-0 text-gray-500">{reportDate(m.date)}</span>
                        <span className="flex-1 min-w-[10rem]">{m.activities.map((a) => a.title).join(", ") || "Materi belum dicatat"}</span>
                        <span className={`px-1.5 py-0.5 rounded font-bold ${statusTone(m.attendance_status)}`}>{STATUS_TEXT[m.attendance_status || "BELUM"]}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {s.note
                  ? <TutorNote label={s.note_by || "Catatan tentor"} note={s.note} />
                  : <p className="text-xs text-gray-500">Belum ada catatan tentor.</p>}
              </SubjectRow>
            ))}
          </div>
        )}
      </ReportSection>

      <ExamTable exams={exams} pending={pending_exams} />
    </div>
  );
}
