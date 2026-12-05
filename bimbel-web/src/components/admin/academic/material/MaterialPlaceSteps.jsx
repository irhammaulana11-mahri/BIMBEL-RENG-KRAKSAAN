import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import { FixLink } from "@/components/admin/academic/classes/steps/StepParts";
import { getCurriculumOptions, getSubjectsByLevel } from "@/services/academic/materialService";
import { getEducationLevels } from "@/services/admin/educationLevelService";
import { getApiErrorMessage } from "@/utils/apiError";
import { activeOnly, jenjangList, levelsOfJenjang } from "@/utils/material";

/**
 * Langkah 1: tingkat -> mapel -> bab dalam bagian buka-tutup. Setelah memilih, bagian berikutnya terbuka.
 * Isi bagian yang tertutup tetap terpasang agar tidak dimuat ulang.
 */
export default function PlaceStep({ place, curriculum, onPlace, onCurriculum }) {
  const [open, setOpen] = useState(curriculum ? "" : "level");
  const toggle = (key) => setOpen((current) => (current === key ? "" : key));

  return (
    <div className="space-y-3">
      <Panel number={1} title="Jenjang & Tingkat" value={place.level?.display_name} open={open === "level"} onToggle={() => toggle("level")}>
        <LevelList
          selected={place.level?.id}
          onSelect={(level) => {
            if (level.id !== place.level?.id) onPlace({ level, subject: null });
            setOpen("subject");
          }}
        />
      </Panel>

      <Panel number={2} title="Mata Pelajaran" value={place.subject?.name} open={open === "subject"} disabled={!place.level} onToggle={() => toggle("subject")}>
        {place.level && (
          <SubjectList
            key={place.level.id}
            level={place.level}
            selected={place.subject?.id}
            onSelect={(subject) => {
              if (subject.id !== place.subject?.id) onPlace({ subject });
              setOpen("chapter");
            }}
          />
        )}
      </Panel>

      <Panel number={3} title="Bab" value={curriculum?.title} open={open === "chapter"} disabled={!place.subject} onToggle={() => toggle("chapter")}>
        {place.subject && <ChapterList key={place.subject.id} subject={place.subject} selected={curriculum?.id} onSelect={onCurriculum} />}
      </Panel>
    </div>
  );
}

function Panel({ number, title, value, open, disabled, onToggle, children }) {
  return (
    <section className={`rounded-2xl border overflow-hidden ${open ? "border-blue-300" : "border-gray-200"}`}>
      <button type="button" onClick={onToggle} disabled={disabled} aria-expanded={open} className="w-full flex items-center gap-3 px-4 py-3 text-left bg-slate-50 enabled:cursor-pointer disabled:opacity-50">
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${value ? "bg-emerald-500 text-white" : "bg-gray-200 text-gray-600"}`}>
          {value ? <Check size={13} /> : number}
        </span>
        <span className="text-sm font-black text-gray-900">{title}</span>
        <span className={`flex-1 text-right text-sm truncate ${value ? "font-bold text-blue-700" : "text-gray-400"}`}>{value || "Belum dipilih"}</span>
        <ChevronDown size={16} className={`shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div hidden={!open} className="border-t border-gray-100">{children}</div>
    </section>
  );
}

/** Tingkat dikelompokkan per jenjang; jenjang dibuka-tutup dengan +/−. */
function LevelList({ selected, onSelect }) {
  const levels = useOptions(useCallback(() => getEducationLevels({ perPage: 100 }), []), "Gagal memuat tingkat kelas.");
  const [openJenjang, setOpenJenjang] = useState([]);

  if (!levels.rows) return <Loading error={levels.error} onReload={levels.reload} />;

  const jenjang = jenjangList(levels.rows);
  if (jenjang.length === 0) {
    return <Empty text="Belum ada tingkat kelas aktif." href="/admin/education-levels" label="Tambahkan di menu Jenjang - Tingkat Kelas" onReload={levels.reload} />;
  }

  return (
    <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
      {jenjang.map((name) => {
        const rows = levelsOfJenjang(levels.rows, name);
        const open = openJenjang.includes(name);
        const toggle = () => setOpenJenjang((current) => (open ? current.filter((j) => j !== name) : [...current, name]));

        return (
          <div key={name}>
            <button type="button" onClick={toggle} aria-expanded={open} className="w-full flex items-center gap-3 px-4 py-2.5 text-left cursor-pointer hover:bg-slate-50">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-slate-300 text-slate-600">
                {open ? <Minus size={12} /> : <Plus size={12} />}
              </span>
              <span className="flex-1 text-sm font-black text-gray-900">{name}</span>
              <span className="text-xs text-gray-400">{rows.length} tingkat</span>
            </button>
            {open && rows.map((l) => <Row key={l.id} name="tingkat-materi" checked={selected === l.id} onSelect={() => onSelect(l)} label={l.display_name} indent />)}
          </div>
        );
      })}
    </div>
  );
}

function SubjectList({ level, selected, onSelect }) {
  const subjects = useOptions(useCallback(() => getSubjectsByLevel(level.id), [level.id]), "Gagal memuat mata pelajaran.");

  if (!subjects.rows) return <Loading error={subjects.error} onReload={subjects.reload} />;

  const rows = activeOnly(subjects.rows);
  if (rows.length === 0) {
    return <Empty text={`Belum ada mata pelajaran untuk ${level.display_name}.`} href="/admin/subjects" label="Tambahkan di menu Mata Pelajaran" onReload={subjects.reload} />;
  }

  return (
    <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
      {rows.map((s) => <Row key={s.id} name="mapel-materi" checked={selected === s.id} onSelect={() => onSelect(s)} label={s.name} note={s.code} />)}
    </div>
  );
}

/** levelOf: id bab acuan; hanya bab setingkat dengannya yang ditawarkan. */
export function ChapterList({ subject, selected, onSelect, levelOf }) {
  const chapters = useOptions(useCallback(() => getCurriculumOptions(subject.id), [subject.id]), "Gagal memuat bab.");

  if (!chapters.rows) return <Loading error={chapters.error} onReload={chapters.reload} />;
  const reference = chapters.rows.find((c) => c.id === levelOf);
  const rows = reference ? chapters.rows.filter((c) => c.education_level_id === reference.education_level_id) : chapters.rows;

  if (rows.length === 0) {
    return <Empty text={`${subject.name} belum punya bab.`} href="/admin/subjects" label="Tambahkan lewat menu Mata Pelajaran" onReload={chapters.reload} />;
  }

  return (
    <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
      {rows.map((c) => (
        <Row key={c.id} name="bab-materi" checked={selected === c.id} onSelect={() => onSelect(c)} label={c.title} note={c.semester && `Semester ${c.semester}`} />
      ))}
    </div>
  );
}

function Row({ name, checked, onSelect, label, note, indent }) {
  return (
    <label className={`flex items-center gap-3 py-2.5 pr-4 cursor-pointer ${indent ? "pl-12" : "pl-4"} ${checked ? "bg-blue-50" : "hover:bg-slate-50"}`}>
      {/* onClick: memilih lagi pilihan yang sama tetap melanjutkan ke bagian berikutnya */}
      <input type="radio" name={name} checked={checked} onChange={() => {}} onClick={onSelect} className="h-4 w-4 accent-blue-600" />
      <span className="flex-1 text-sm font-bold text-gray-900">{label}</span>
      {note && <span className="text-xs text-gray-500">{note}</span>}
    </label>
  );
}

/** Daftar pilihan dari API; rows null selama belum termuat. `fetch` harus stabil (useCallback). */
function useOptions(fetch, fallback) {
  const [state, setState] = useState({ rows: null, error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    setState({ rows: null, error: "" });
    fetch()
      .then((res) => !stale && setState({ rows: res.data.data || [], error: "" }))
      .catch((err) => !stale && setState({ rows: null, error: getApiErrorMessage(err, fallback) }));
    return () => { stale = true; };
  }, [fetch, fallback, attempt]);

  return { ...state, reload: () => setAttempt((n) => n + 1) };
}

function Loading({ error, onReload }) {
  if (!error) return <p className="py-5 text-center text-sm text-gray-400">Memuat...</p>;

  return (
    <p className="p-4 text-sm font-semibold text-rose-600" role="alert">
      {error} <button type="button" onClick={onReload} className="underline cursor-pointer">Coba lagi</button>
    </p>
  );
}

function Empty({ text, href, label, onReload }) {
  return (
    <div className="bg-amber-50 p-4 space-y-2">
      <p className="text-sm font-semibold text-amber-800">{text}</p>
      <FixLink href={href} label={label} onReload={onReload} />
    </div>
  );
}
