import { REQUEST_STATUS, formatSessionDate } from "@/services/parent/parentService";

// Riwayat pengajuan pindah jadwal milik pengguna (tentor / orang tua)
export default function RescheduleRequestList({ requests = [], onCancel }) {
  if (requests.length === 0) return null;

  return (
    <div className="border border-gray-200 rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 font-black text-gray-900 text-sm">Riwayat Pengajuan Pindah Jadwal</div>
      <div className="divide-y divide-gray-100">
        {requests.map((r) => (
          <div key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
            <div className="text-sm">
              <p className="font-bold text-gray-900">{r.session?.subject_name} • {r.session?.class_name}{r.student_name && ` • ${r.student_name}`}</p>
              <p className="text-xs text-gray-500 mt-0.5">
                {formatSessionDate(r.original_date, { day: "numeric", month: "short" })} {r.original_start_time} → <b className="text-gray-800">{formatSessionDate(r.proposed_date, { weekday: "short", day: "numeric", month: "short" })} {r.proposed_start_time}-{r.proposed_end_time}</b>
              </p>
              <p className="text-xs text-gray-400 mt-0.5">Alasan: {r.reason}</p>
              {r.review_note && <p className={`text-xs mt-0.5 ${r.status === "REJECTED" ? "text-rose-600" : "text-emerald-700"}`}>Catatan Admin: {r.review_note}</p>}
            </div>
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${REQUEST_STATUS[r.status]?.className}`}>{REQUEST_STATUS[r.status]?.label}</span>
              {r.status === "PENDING" && <button onClick={() => onCancel(r)} className="text-xs font-bold text-gray-500 hover:text-rose-600">Batalkan</button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
