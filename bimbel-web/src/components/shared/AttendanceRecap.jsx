import { STUDENT_STATUSES, STATUS_TEXT, statusTone } from "@/utils/attendance";

/** Rekap kehadiran pada rentang yang sedang dilihat. items: [{ id, name?, HADIR, IZIN, SAKIT, ALPA, total }] */
export default function AttendanceRecap({ items }) {
  if (!items.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-2">
      <p className="text-sm font-black text-gray-900">Rekap kehadiran <span className="font-semibold text-gray-400 text-xs">(sesuai rentang yang dipilih)</span></p>
      {items.map((item) => (
        <div key={item.id} className="flex flex-wrap items-center gap-2 text-xs">
          {item.name && <span className="font-bold text-gray-800 min-w-[120px]">{item.name}</span>}
          {STUDENT_STATUSES.map((s) => (
            <span key={s} className={`px-2 py-1 rounded-lg font-bold ${statusTone(s)}`}>{STATUS_TEXT[s]} {item[s]}</span>
          ))}
          <span className="text-gray-500">dari {item.total} sesi yang diabsen</span>
        </div>
      ))}
    </div>
  );
}
