import { useEffect, useState } from "react";
import StudentSessionRow from "@/components/student/StudentSessionRow";
import AgendaHeader from "@/components/shared/agenda/AgendaHeader";
import AgendaList from "@/components/shared/agenda/AgendaList";
import SessionDetailModal from "@/components/shared/agenda/SessionDetailModal";
import AttendanceRecap from "@/components/shared/AttendanceRecap";
import { getStudentSessions, getStudentSession } from "@/services/student/learningService";
import { dateOffset } from "@/services/parent/parentService";
import { getApiErrorMessage } from "@/utils/apiError";
import { currentPeriod } from "@/utils/format";
import { countStatuses } from "@/utils/attendance";
import { AGENDA_TABS, agendaRange, groupByDay } from "@/utils/agenda";

export default function StudentLearningPage() {
  const [tab, setTab] = useState("upcoming");
  const [month, setMonth] = useState(currentPeriod());
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  const loadSessions = () => {
    setLoading(true);
    getStudentSessions(agendaRange(tab, month, dateOffset(0)))
      .then((res) => {
        setSessions(res.data.data || []);
        setError("");
      })
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat jadwal.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSessions();
  }, [tab, month]);

  const recap = [{ id: "saya", ...countStatuses(sessions.map((s) => s.attendance_status)) }].filter((r) => r.total > 0);

  return (
    <div className="page-card space-y-6 animate-in fade-in">
      <AgendaHeader
        title="Jadwal Belajar"
        subtitle="Sesi kelas Anda, kehadiran, dan yang dibahas di tiap sesi."
        tabs={AGENDA_TABS} tab={tab} onTab={setTab} month={month} onMonth={setMonth}
        onRefresh={loadSessions} loading={loading}
      />

      {!loading && !error && <AttendanceRecap items={recap} />}

      <AgendaList
        tab={tab} days={groupByDay(sessions, tab)} loading={loading} error={error} onRetry={loadSessions}
        renderRow={(s) => <StudentSessionRow key={s.id} session={s} onOpen={() => setSelected(s.id)} />}
      />

      <SessionDetailModal sessionId={selected} fetchSession={getStudentSession} onClose={() => setSelected(null)} />
    </div>
  );
}
