import { ExternalLink } from "lucide-react";
import { getLocationRequests } from "@/services/academic/requestService";
import { formatSessionDate } from "@/services/parent/parentService";
import { mapsLink } from "@/utils/geo";
import { distanceLabel, locationState } from "@/utils/requests";
import RequestBoard from "@/components/admin/academic/request/RequestBoard";
import RequestCard from "@/components/admin/academic/request/RequestCard";
import LocationDecisionModal from "@/components/admin/academic/request/LocationDecisionModal";

const when = (session) =>
  `${formatSessionDate(session?.session_date, { weekday: "short", day: "numeric", month: "short" })} ${session?.start_time}–${session?.end_time}`;

export default function LocationRequestPage() {
  return (
    <RequestBoard
      title="Pengajuan Lokasi Les Sementara"
      description="Usulan tempat les lain untuk satu sesi. Setelah disetujui, tentor wajib absen GPS di titik itu (toleransi 100 m)."
      fetcher={getLocationRequests}
      pendingKey="location"
      approvedDesc="Titik absen sesi"
      renderCard={(r, onDecide) => (
        <RequestCard
          request={r}
          meta={`${r.session?.students_count ?? 0} siswa · ${r.session?.tentor_name || "-"} · ${when(r.session)}`}
          from={r.session?.current_location}
          toLabel={r.status === "APPROVED" ? "Dipakai" : "Usulan"}
          to={r.location_name}
          extra={
            <div className="text-xs text-gray-500">
              <p>{r.address}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3">
                {distanceLabel(r.distance_meter) && <span className="font-bold text-gray-700">{distanceLabel(r.distance_meter)}</span>}
                <a href={mapsLink(r.latitude, r.longitude)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline">Lihat titik <ExternalLink size={11} /></a>
              </p>
            </div>
          }
          state={locationState(r)}
          onDecide={onDecide}
        />
      )}
      renderModal={(decision, onClose, onDone) => <LocationDecisionModal decision={decision} onClose={onClose} onDone={onDone} />}
    />
  );
}
