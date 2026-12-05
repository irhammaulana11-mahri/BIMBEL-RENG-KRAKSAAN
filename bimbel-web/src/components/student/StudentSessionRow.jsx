import { Video } from "lucide-react";
import AgendaRow from "@/components/shared/agenda/AgendaRow";
import { ACTIVITY_TYPE } from "@/services/student/learningService";
import { ATTENDANCE_LABEL } from "@/services/parent/parentService";

/** Baris sesi siswa: kehadiran, yang dibahas, dan tombol masuk kelas online. */
export default function StudentSessionRow({ session, onOpen, showDate = false }) {
  const attendance = ATTENDANCE_LABEL[session.attendance_status];
  const joinable = session.class_type === "ONLINE" && session.meeting_url && !["COMPLETED", "CANCELLED"].includes(session.status);

  return (
    <AgendaRow
      session={session}
      onOpen={onOpen}
      showDate={showDate}
      line={`${session.tentor_name || "-"} • ${session.class_name}`}
      actions={joinable && (
        <a href={session.meeting_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold">
          <Video size={14} /> Masuk kelas
        </a>
      )}
    >
      {(attendance || session.activities?.length > 0) && (
        <span className="flex flex-wrap gap-1.5 mt-2">
          {attendance && <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${attendance.className}`}>{attendance.label}</span>}
          {session.activities?.map((a) => (
            <span key={a.id} className={`px-2 py-0.5 rounded text-[10px] font-bold ${ACTIVITY_TYPE[a.type]?.className}`}>{ACTIVITY_TYPE[a.type]?.label}: {a.title}</span>
          ))}
        </span>
      )}
    </AgendaRow>
  );
}
