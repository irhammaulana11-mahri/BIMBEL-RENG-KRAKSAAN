import { useCallback, useEffect, useState } from "react";
import { Search, CalendarCheck2, Users, UserCheck, AlarmClock } from "lucide-react";
import PremiumStatCard from "@/components/ui/StatCard";
import { getAttendanceSessions } from "@/services/academic/attendanceService";
import SessionAttendanceDrawer from "./SessionAttendanceDrawer";
import DateField from "@/components/ui/DateField";
import MonthField from "@/components/ui/MonthField";
import RefreshButton from "@/components/ui/RefreshButton";
import { TablePagination } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/StateViews";
import useClientPagination from "@/hooks/useClientPagination";
import { getApiErrorMessage } from "@/utils/apiError";
import { currentPeriod, todayDate } from "@/utils/format";
import { formatSessionDate } from "@/services/parent/parentService";
import { STATUS_TEXT, statusTone, sessionState, periodSummary, shortDuration } from "@/utils/attendance";

export const NEEDS = [
  { value: "unfinished", label: "Belum diakhiri" },
  { value: "students_incomplete", label: "Absensi kurang" },
  { value: "tentor_missing", label: "Tentor belum absen" },
];

const MODES = [{ value: "harian", label: "Harian" }, { value: "bulanan", label: "Bulanan" }];
const fieldClass = "rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-blue-500";

/** Daftar sesi dengan absensi tentor & siswa. initialNeed: filter "perlu tindakan" dari tautan dashboard. */
export default function AttendanceSessionList({ initialNeed = "" }) {
  const [mode, setMode] = useState("harian");
  const [need, setNeed] = useState(NEEDS.some((n) => n.value === initialNeed) ? initialNeed : "");
  const [date, setDate] = useState(todayDate());
  const [month, setMonth] = useState(currentPeriod());
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [needs, setNeeds] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const { pageRows, pagination, onPageChange } = useClientPagination(rows, 10);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(keyword.trim()), 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  // active: jawaban filter lama tidak boleh menimpa filter yang sedang dipilih
  const load = useCallback(async (active = () => true) => {
    setLoading(true);
    try {
      const params = need ? { filter_mode: "perlu", need } : mode === "harian" ? { filter_mode: mode, date } : { filter_mode: mode, month };
      // Tanggal yang dikosongkan dianggap hari ini agar tidak memuat seluruh riwayat
      if (params.filter_mode === "harian" && !params.date) params.date = todayDate();
      const res = await getAttendanceSessions({ ...params, keyword: search || undefined });
      if (!active()) return;
      setRows(res.data.data || []);
      setNeeds(res.data.needs || {});
      setError("");
    } catch (err) {
      if (active()) setError(getApiErrorMessage(err, "Gagal memuat sesi."));
    } finally {
      if (active()) setLoading(false);
    }
  }, [mode, need, date, month, search]);

  useEffect(() => {
    let current = true;
    onPageChange(1);
    load(() => current);
    return () => { current = false; };
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = periodSummary(rows);
  const stat = (value) => (loading || error ? "-" : value);

  return (
    <div className="space-y-4">
      {/* Daftar "perlu tindakan" bukan satu periode utuh, jadi ringkasannya tidak ditampilkan */}
      {!need && (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <PremiumStatCard compact title="Sesi berlangsung" value={stat(summary.held)} desc={`dari ${summary.total} terjadwal, ${summary.cancelled} dibatalkan`} icon={CalendarCheck2} colorClass="text-blue-700" />
          <PremiumStatCard compact title="Kehadiran siswa" value={stat(summary.studentRate === null ? "-" : `${summary.studentRate}%`)} desc={`${summary.studentsPresent} hadir dari ${summary.studentsFilled} yang diabsen`} icon={Users} colorClass="text-green-700" />
          <PremiumStatCard compact title="Kehadiran tentor" value={stat(`${summary.tentorPresent}/${summary.held}`)} desc="hadir dari sesi berlangsung" icon={UserCheck} colorClass="text-indigo-700" />
          <PremiumStatCard compact title="Tentor terlambat" value={stat(summary.lateCount)} desc={`total ${shortDuration(summary.lateMinutes)}`} icon={AlarmClock} colorClass="text-red-700" />
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-gray-100 p-1 rounded-xl">
            {MODES.map((m) => (
              <button key={m.value} type="button" aria-pressed={!need && mode === m.value} onClick={() => { setNeed(""); setMode(m.value); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${!need && mode === m.value ? "bg-white text-blue-600 shadow-xs" : "text-gray-500"}`}>{m.label}</button>
            ))}
          </div>
          {!need && (
            <div className="w-44">
              {mode === "harian"
                ? <DateField aria-label="Tanggal" value={date} onChange={setDate} className={fieldClass} />
                : <MonthField aria-label="Bulan" value={month} onChange={setMonth} className={fieldClass} />}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 lg:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" aria-label="Cari sesi" placeholder="Cari kelas, mapel, tentor..." value={keyword} onChange={(e) => setKeyword(e.target.value)} className={`${fieldClass} w-full pl-9`} />
          </div>
          <RefreshButton onClick={() => load()} loading={loading} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-gray-500">Perlu tindakan:</span>
        {NEEDS.map((n) => {
          const total = needs[n.value] ?? 0;
          const on = need === n.value;
          return (
            <button key={n.value} type="button" aria-pressed={on} onClick={() => setNeed(on ? "" : n.value)}
              className={`px-3 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${on ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-slate-200 text-slate-600"}`}>
              {n.label}
              <span className={`px-1.5 rounded-full text-[10px] ${total ? "bg-rose-500 text-white" : "bg-slate-100 text-slate-500"}`}>{total}</span>
            </button>
          );
        })}
        {need && <span className="text-xs text-gray-400">Sesi yang sudah lewat dalam 60 hari terakhir.</span>}
      </div>

      {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}

      {loading ? (
        <div className="space-y-3 animate-pulse">{[...Array(3)].map((_, i) => <div key={i} className="h-24 rounded-2xl bg-slate-100" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState card title={need ? "Tidak ada yang perlu ditindak" : "Belum ada sesi"}
          description={search ? "Tidak ada sesi yang cocok dengan pencarian." : need ? "Semua sesi lewat sudah beres." : "Tidak ada sesi pada tanggal ini."} />
      ) : (
        <div className="space-y-3">
          {pageRows.map((row) => <SessionItem key={row.session_id} row={row} onOpen={() => setSelected(row.session_id)} />)}
          <TablePagination pagination={pagination} onPageChange={onPageChange} label="sesi" />
        </div>
      )}

      <SessionAttendanceDrawer sessionId={selected} onClose={() => setSelected(null)} onChanged={() => load()} />
    </div>
  );
}

function SessionItem({ row, onOpen }) {
  const state = sessionState(row);
  const counted = row.session_status !== "CANCELLED" && !row.is_upcoming;
  return (
    <div className="border border-gray-200 rounded-2xl bg-white p-4 flex flex-wrap items-center gap-3">
      <div className="flex-1 min-w-[240px] space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-bold text-gray-500">{formatSessionDate(row.session_date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · {row.start_time} - {row.end_time}</p>
          <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${state.className}`}>{state.label}</span>
        </div>
        <p className="font-bold text-gray-900">{row.subject_name} · {row.class_name}</p>
        <p className="text-xs text-gray-600 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>Tentor: <b className="text-gray-800">{row.tentor_name}</b></span>
          {counted && <span className={`px-1.5 py-0.5 rounded-md font-bold ${statusTone(row.attendance_status)}`}>{STATUS_TEXT[row.attendance_status]}</span>}
          {row.checkin_time && <span>{row.checkin_time} {row.late_minutes > 0 ? <b className="text-rose-600">(terlambat {row.late_minutes} mnt)</b> : "(tepat waktu)"}</span>}
        </p>
        <p className="text-xs text-gray-600">
          {counted ? (
            <>Siswa: <b className={row.students_filled < row.total_students ? "text-amber-700" : "text-gray-800"}>{row.students_filled}/{row.total_students} terisi</b>, {row.present_count} hadir</>
          ) : <>Siswa: {row.total_students} terdaftar</>}
        </p>
      </div>
      <button type="button" onClick={onOpen} className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer">Buka</button>
    </div>
  );
}
