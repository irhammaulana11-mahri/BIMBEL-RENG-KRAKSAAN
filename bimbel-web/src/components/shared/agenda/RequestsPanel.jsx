import { EmptyState } from "@/components/ui/StateViews";
import LocationRequestList from "../LocationRequestList";
import RescheduleRequestList from "./RescheduleRequestList";

/** Isi tab "Pengajuan": pindah jadwal dan lokasi les sementara. */
export default function RequestsPanel({ reschedules, locations, onCancelReschedule, onCancelLocation }) {
  if (!reschedules.length && !locations.length) {
    return <EmptyState card title="Belum ada pengajuan" description="Pengajuan pindah jadwal dan lokasi les sementara akan tampil di sini." />;
  }
  return (
    <div className="space-y-5">
      <RescheduleRequestList requests={reschedules} onCancel={onCancelReschedule} />
      <div className="[&>div]:mt-0"><LocationRequestList requests={locations} onCancel={onCancelLocation} /></div>
    </div>
  );
}
