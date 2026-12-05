import { getRescheduleRequests } from "@/services/academic/requestService";
import { formatSessionDate } from "@/services/parent/parentService";
import { requestState } from "@/utils/requests";
import RequestBoard from "@/components/admin/academic/request/RequestBoard";
import RequestCard from "@/components/admin/academic/request/RequestCard";
import RescheduleDecisionModal from "@/components/admin/academic/request/RescheduleDecisionModal";

const slot = (date, start, end) =>
  `${formatSessionDate(date, { weekday: "short", day: "numeric", month: "short" })} ${start}${end ? `–${end}` : ""}`;

export default function RescheduleRequestPage() {
  return (
    <RequestBoard
      title="Pengajuan Pindah Jadwal"
      description="Usulan dari orang tua dan tentor. Persetujuan memindahkan sesi untuk seluruh siswa kelas."
      fetcher={getRescheduleRequests}
      pendingKey="reschedule"
      approvedDesc="Sesi dipindahkan"
      renderCard={(r, onDecide) => (
        <RequestCard
          request={r}
          meta={`${r.session?.students_count ?? 0} siswa · ${r.session?.tentor_name || "-"}`}
          from={slot(r.original_date, r.original_start_time)}
          to={slot(r.proposed_date, r.proposed_start_time, r.proposed_end_time)}
          toLabel={r.status === "APPROVED" ? "Dipindah ke" : "Usulan"}
          extra={r.adjusted && <p className="text-xs font-semibold text-amber-700">Usulan asli: {slot(r.requested_date, r.requested_start_time, r.requested_end_time)}</p>}
          state={requestState(r)}
          onDecide={onDecide}
        />
      )}
      renderModal={(decision, onClose, onDone) => <RescheduleDecisionModal decision={decision} onClose={onClose} onDone={onDone} />}
    />
  );
}
