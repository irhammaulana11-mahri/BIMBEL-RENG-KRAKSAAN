import { useCallback, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { getTentorsForClass } from "@/services/academic/classService";
import { getApiErrorMessage } from "@/utils/apiError";
import { autoAssignTentors, filterTentorRows, qualifiedTentors } from "@/utils/classRoom";
import { FixLink, NeedLevel, SearchBox, StepHeading, TEXT_BUTTON } from "./StepParts";

/** Semua tentor yang menguasai tiap mapel langsung terlihat; pilih satu per mapel. */
export default function StepTentors({ form, set, errors, levelName }) {
  const [tentors, setTentors] = useState(null); // null selama belum termuat
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const level = form.education_level_id;
  const subjectIds = form.subjects.map((s) => s.subject_id).join(",");

  const load = useCallback(() => {
    if (!level || !subjectIds) return;
    setError("");
    setTentors(null);
    getTentorsForClass({ education_level_id: level, subject_ids: subjectIds.split(",") })
      .then((res) => setTentors(res.data || []))
      .catch((err) => setError(getApiErrorMessage(err, "Gagal memuat tentor.")));
  }, [level, subjectIds]);

  useEffect(() => {
    load();
  }, [load]);

  if (!level) return <NeedLevel />;
  if (form.subjects.length === 0) {
    return <p className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed text-gray-400 text-sm">Belum ada mata pelajaran yang dipilih di langkah Mapel.</p>;
  }

  const filled = form.subjects.filter((s) => s.tentor_id).length;
  const visible = filterTentorRows(form.subjects, tentors ?? [], search);
  const canAutoFill = Boolean(tentors) && autoAssignTentors(form.subjects, tentors).some((s, i) => s !== form.subjects[i]);

  const choose = (subjectId, tentor) =>
    set((prev) => ({
      subjects: prev.subjects.map((s) =>
        String(s.subject_id) === String(subjectId) ? { ...s, tentor_id: tentor?.id ?? "", tentor_name: tentor?.name ?? "" } : s
      ),
    }));

  return (
    <div className="space-y-3">
      <StepHeading
        title={`Tentor untuk ${levelName || "tingkat ini"}`}
        hint="Pilih satu tentor per mapel. Boleh dikosongkan dan diisi belakangan."
        badge={`${filled} dari ${form.subjects.length} mapel sudah bertentor`}
        badgeTone={filled === form.subjects.length ? "bg-emerald-50 text-emerald-700 border-emerald-100" : undefined}
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Cari mapel atau tentor..." />
        <button type="button" disabled={!canAutoFill} onClick={() => set((prev) => ({ subjects: autoAssignTentors(prev.subjects, tentors) }))} className={TEXT_BUTTON}>
          Isi otomatis yang hanya 1 pilihan
        </button>
      </div>
      {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
      {visible.length === 0 && <p className="text-center text-sm text-gray-400 py-6">Tidak ada mapel atau tentor yang cocok.</p>}

      {visible.map((s) => {
        const index = form.subjects.indexOf(s);
        const options = qualifiedTentors(tentors ?? [], s.subject_id);
        // Tentor tersimpan yang tidak lagi memenuhi syarat tetap diperlihatkan agar bisa diganti
        const unlisted = s.tentor_id && !options.some((t) => String(t.id) === String(s.tentor_id));
        const rowError = errors[`subjects.${index}.tentor_id`];

        return (
          <fieldset key={s.subject_id} className={`rounded-2xl border overflow-hidden ${rowError ? "border-rose-300" : "border-gray-200"}`}>
            <legend className="sr-only">Tentor {s.subject_name}</legend>
            <p className="px-4 py-2 bg-slate-50 border-b border-gray-100 text-sm font-black text-gray-900" aria-hidden="true">{s.subject_name}</p>
            <div className="divide-y divide-gray-100">
              {!tentors && !error && <p className="px-4 py-3 text-sm text-gray-400">Memuat tentor...</p>}
              {unlisted && (
                <Choice name={s.subject_id} checked onSelect={() => {}} label={s.tentor_name || "Tentor tersimpan"} note={tentors ? "Tidak sesuai, silakan ganti" : ""} warn />
              )}
              {options.map((t) => (
                <Choice key={t.id} name={s.subject_id} checked={String(s.tentor_id) === String(t.id)} onSelect={() => choose(s.subject_id, t)} label={t.name} note={t.code} />
              ))}
              {tentors && options.length === 0 && (
                <div className="px-4 py-3 space-y-1.5">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-700"><AlertTriangle size={14} /> Belum ada tentor yang menguasai</p>
                  <FixLink href="/admin/tentors" label="Tambahkan mapel ke tentor di menu Tentor" onReload={load} />
                </div>
              )}
              {(options.length > 0 || unlisted) && <Choice name={s.subject_id} checked={!s.tentor_id} onSelect={() => choose(s.subject_id)} label="Belum ditentukan" muted />}
            </div>
            {rowError && <p className="px-4 py-2 text-xs font-semibold text-rose-600">{rowError}</p>}
          </fieldset>
        );
      })}
    </div>
  );
}

function Choice({ name, checked, onSelect, label, note, muted, warn }) {
  return (
    <label className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer ${checked ? "bg-blue-50" : "hover:bg-slate-50"}`}>
      <input type="radio" name={`tentor-${name}`} checked={checked} onChange={onSelect} className="h-4 w-4 accent-blue-600" />
      <span className={`flex-1 min-w-0 text-sm ${muted ? "text-gray-500" : "font-bold text-gray-900"}`}>{label}</span>
      {note && <span className={`text-xs ${warn ? "font-semibold text-amber-700" : "text-gray-500"}`}>{note}</span>}
    </label>
  );
}
