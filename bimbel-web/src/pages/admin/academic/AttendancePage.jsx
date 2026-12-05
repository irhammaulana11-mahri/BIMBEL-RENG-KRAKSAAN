import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AttendanceSessionList from "@/components/admin/academic/attendance/AttendanceSessionList";
import AttendanceCorrectionTab from "@/components/admin/academic/attendance/AttendanceCorrectionTab";
import PageHeader from "@/components/ui/PageHeader";
import { getAttendanceCorrections } from "@/services/academic/attendanceService";

export default function AttendancePage() {
  // ?tab=koreksi (notifikasi koreksi) dan ?perlu=unfinished (dashboard)
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "koreksi" ? "koreksi" : "sesi";
  const [pending, setPending] = useState(0);

  const countPending = useCallback(() => {
    getAttendanceCorrections({ status: "PENDING" }).then((res) => setPending(res.data.data?.length || 0)).catch(() => {});
  }, []);

  useEffect(() => { countPending(); }, [countPending, tab]);

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <PageHeader title="Manajemen Absensi" description="Kehadiran tentor & siswa per sesi, dan koreksi absensi yang terkunci." />

      <div className="flex overflow-x-auto border-b border-slate-200">
        {[["sesi", "Sesi"], ["koreksi", "Koreksi"]].map(([value, label]) => (
          <button key={value} type="button" aria-pressed={tab === value} onClick={() => setParams(value === "koreksi" ? { tab: value } : {}, { replace: true })}
            className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
              tab === value ? "border-brand-500 text-brand-600" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}>
            {label}
            {value === "koreksi" && pending > 0 && <span className="px-1.5 rounded-full bg-rose-500 text-white text-[10px]">{pending}</span>}
          </button>
        ))}
      </div>

      {tab === "sesi"
        ? <AttendanceSessionList key={params.get("perlu") || ""} initialNeed={params.get("perlu") || ""} />
        : <AttendanceCorrectionTab onDecided={countPending} />}
    </div>
  );
}
