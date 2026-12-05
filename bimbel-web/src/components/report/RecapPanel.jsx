import { useEffect, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { getPortalRecaps, getPortalRecapDetail, getPortalRecapTrend, formatScore, formatPercent } from "@/services/academic/progressReportService";
import { AttendanceBar, PredicateBadge, ExamTable } from "./ReportCardView";
import TrendChart from "./TrendChart";
import MonthField from "@/components/ui/MonthField";
import { EmptyState } from "@/components/ui/StateViews";
import { getApiErrorMessage } from "@/utils/apiError";
import { currentPeriod, formatPeriod } from "@/utils/format";
import { reportDate, recordedSessions, attendanceText } from "@/utils/report";
import { STATUS_TEXT, statusTone } from "@/utils/attendance";
import { classChoices, pickRecapRow, scoreChange, shiftPeriod, studentChoices, trendEndPeriod } from "@/utils/progress";

const control = "rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white font-medium text-gray-700";
const arrow = "p-2 rounded-xl border border-gray-300 bg-white text-gray-700 cursor-pointer disabled:opacity-40 disabled:cursor-default";

/** Data satu permintaan, disimpan bersama kuncinya agar angka pilihan sebelumnya tidak ikut tampil. */
function useKeyed(key, load, onError) {
  const [result, setResult] = useState({});

  useEffect(() => {
    if (!key) return;
    let current = true;
    load()
      .then((res) => current && setResult({ key, data: res.data.data }))
      .catch((err) => {
        if (!current) return;
        setResult({ key, failed: true });
        onError(getApiErrorMessage(err, "Gagal memuat rekap."));
      });
    return () => { current = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return result.key === key ? result : {};
}

/** Rekap bulanan langsung di halaman: tren enam bulan, tiap mata pelajaran, dan nilai ujian. */
export default function RecapPanel({ role }) {
  const isParent = role === "parent";
  const [period, setPeriod] = useState(currentPeriod());
  const [selection, setSelection] = useState({ studentId: "", classId: "" });
  const [error, setError] = useState("");

  const list = useKeyed(`${role}|${period}`, () => getPortalRecaps(role, { period }), setError);
  const rows = list.data ?? [];
  const row = pickRecapRow(rows, selection.studentId, selection.classId);

  // Siswa tidak mengirim student_id (rekap dirinya sendiri)
  const target = row && { class_id: row.class_id, ...(isParent && { student_id: row.student_id }) };
  const targetKey = row && `${role}|${row.class_id}|${row.student_id}`;
  const end = trendEndPeriod(period, currentPeriod());

  const trend = useKeyed(row && `${targetKey}|${end}`, () => getPortalRecapTrend(role, { period: end, ...target }), setError);
  const detail = useKeyed(row && `${targetKey}|${period}`, () => getPortalRecapDetail(role, { period, ...target }), setError);

  const choose = (next) => { setError(""); setSelection(next); };
  // Pilihan yang sedang tampil dikunci sebelum pindah bulan, agar tidak melompat ke kelas atau anak lain
  const goTo = (next) => {
    setError("");
    if (row) setSelection({ studentId: row.student_id, classId: row.class_id });
    setPeriod(next);
  };

  const children = isParent ? studentChoices(rows) : [];
  const classes = row ? classChoices(rows, row.student_id) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Bulan sebelumnya" onClick={() => goTo(shiftPeriod(period, -1))} className={arrow}><ChevronLeft className="w-5 h-5" /></button>
        <div className="w-44"><MonthField aria-label="Bulan" value={period} onChange={goTo} maxDate={new Date()} className={control} /></div>
        <button type="button" aria-label="Bulan berikutnya" disabled={period >= currentPeriod()} onClick={() => goTo(shiftPeriod(period, 1))} className={arrow}><ChevronRight className="w-5 h-5" /></button>
        {period === currentPeriod() && <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 text-xs font-bold">Sementara: bulan masih berjalan</span>}
      </div>

      {children.length > 1 && (
        <Chips label="Anak" items={children} active={row?.student_id} onPick={(id) => choose({ studentId: id, classId: "" })} />
      )}
      {classes.length > 1 && (
        <Chips label="Kelas" items={classes} active={row?.class_id} onPick={(id) => choose({ studentId: row.student_id, classId: id })} />
      )}

      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}

      {!list.data && !list.failed ? (
        <Loading />
      ) : !row ? (
        !error && <EmptyState card title="Belum ada rekap" description={`Belum ada data belajar pada ${formatPeriod(period)}.`} />
      ) : (
        <>
          <p className="text-sm text-gray-500">
            {isParent && <><span className="font-black text-gray-900">{row.student_name}</span> • </>}
            {row.class_name} • {formatPeriod(period)}
          </p>

          {!detail.data ? (
            !detail.failed && <Loading />
          ) : (
            <>
              <Overview recap={detail.data} months={trend.data} period={period} onSelect={goTo} />
              <Subjects subjects={detail.data.subjects} />
              <ExamTable exams={detail.data.exams} pending={detail.data.pending_exams} />
            </>
          )}
        </>
      )}
    </div>
  );
}

const Loading = () => <p className="p-10 text-center text-sm text-gray-500">Memuat...</p>;

function Chips({ label, items, active, onPick }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button key={item.id} type="button" aria-pressed={active === item.id} onClick={() => onPick(item.id)}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${active === item.id ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{item.name}</button>
      ))}
    </div>
  );
}

/** Dua angka utama bulan terpilih beserta trennya; dua grafik terpisah agar tidak berbagi sumbu. */
function Overview({ recap, months, period, onSelect }) {
  const { attendance, exam, pending_exams = 0 } = recap;
  const change = scoreChange(exam.average, exam.previous_average);
  const detailText = [
    attendanceText(attendance),
    attendance.izin > 0 && `Izin ${attendance.izin}`,
    attendance.sakit > 0 && `Sakit ${attendance.sakit}`,
    attendance.alpa > 0 && `Alpa ${attendance.alpa}`,
  ].filter(Boolean).join(" • ");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <section className="border border-gray-200 rounded-2xl p-4 space-y-2">
        <h2 className="text-xs font-bold text-gray-600 uppercase">Kehadiran</h2>
        <p className="text-3xl font-black text-gray-900">{formatPercent(attendance.percentage)}</p>
        {months && <TrendChart months={months} field="attendance_percentage" format={formatPercent} label="Kehadiran" selected={period} onSelect={onSelect} />}
        <p className="text-xs text-gray-600">{detailText}</p>
      </section>
      <section className="border border-gray-200 rounded-2xl p-4 space-y-2">
        <h2 className="text-xs font-bold text-gray-600 uppercase">Rata-rata Nilai Ujian</h2>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-3xl font-black text-gray-900">{formatScore(exam.average)}</p>
          <PredicateBadge score={exam.average} />
          {change !== null && <Change value={change} />}
        </div>
        {months && <TrendChart months={months} field="exam_average" format={formatScore} label="Rata-rata nilai" selected={period} onSelect={onSelect} />}
        <p className="text-xs text-gray-600">{exam.count} ujian dinilai{pending_exams > 0 && ` • ${pending_exams} essay menunggu penilaian`}</p>
      </section>
    </div>
  );
}

function Change({ value }) {
  if (value === 0) return <span className="text-xs font-bold text-gray-600">Sama dengan bulan lalu</span>;
  const Icon = value > 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold ${value > 0 ? "text-emerald-700" : "text-rose-700"}`}>
      <Icon className="w-3.5 h-3.5" /> {value > 0 ? "Naik" : "Turun"} {formatScore(Math.abs(value))} dari bulan lalu
    </span>
  );
}

function Subjects({ subjects }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-indigo-600" /> Mata Pelajaran</h2>
      {subjects.length === 0 ? (
        <EmptyState card title="Belum ada kegiatan" description="Belum ada sesi, ujian, atau catatan pada bulan ini." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {subjects.map((s) => (
            <article key={s.subject_id} className="border border-gray-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-black text-gray-900">{s.subject_name}</h3>
                  <p className="text-xs text-gray-500">{s.tentor_name || "Tentor belum ditentukan"}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xl font-black text-gray-900" aria-label={`Nilai ${formatScore(s.exam_average)}`}>{formatScore(s.exam_average)}</span>
                  <PredicateBadge score={s.exam_average} />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1"><AttendanceBar percentage={s.attendance_percentage} /></div>
                <span className="text-xs text-gray-600 whitespace-nowrap">Hadir {s.hadir}/{recordedSessions(s)}</span>
              </div>
              {s.note ? (
                <blockquote className="bg-slate-50 rounded-xl px-3 py-2 text-sm text-gray-700 whitespace-pre-line">
                  <span className="block text-xs font-bold text-gray-500">Catatan {s.note_by || "tentor"}</span>
                  {s.note}
                </blockquote>
              ) : (
                <p className="text-xs text-gray-500">Belum ada catatan tentor.</p>
              )}
              {s.meetings.length > 0 && <Meetings meetings={s.meetings} />}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Meetings({ meetings }) {
  return (
    <details>
      <summary className="text-xs font-bold text-blue-700 cursor-pointer">{meetings.length} pertemuan</summary>
      <ul className="mt-2 space-y-1">
        {meetings.map((m, i) => (
          <li key={i} className="flex items-baseline gap-2 text-xs text-gray-700">
            <span className="w-20 shrink-0 text-gray-500">{reportDate(m.date)}</span>
            <span className="flex-1">{m.activities.map((a) => a.title).join(", ")}</span>
            <span className={`px-1.5 py-0.5 rounded font-bold shrink-0 ${statusTone(m.attendance_status)}`}>{STATUS_TEXT[m.attendance_status || "BELUM"]}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
