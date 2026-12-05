import { useEffect, useState } from "react";
import { History, Search } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import TablePagination from "@/components/ui/table/TablePagination";
import { EmptyState } from "@/components/ui/StateViews";
import useClientPagination from "@/hooks/useClientPagination";
import { getQuestionSources, importQuestions, getApiErrorMessage } from "@/services/exam/examService";

const TYPE_LABEL = {
  MULTIPLE_CHOICE: "Pilihan Ganda",
  TRUE_FALSE: "Benar / Salah",
  SHORT_ANSWER: "Isian Singkat",
  ESSAY: "Essay",
};

const fieldClass = "rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-purple-500";

const answerText = (q) => {
  if (q.question_type === "TRUE_FALSE") return q.correct_answer === "TRUE" ? "Benar" : "Salah";
  if (q.question_type === "SHORT_ANSWER") return q.correct_answer?.split("|").join(" / ");
  return null;
};

/** Pilih soal dari ujian lain pada mapel yang sama untuk disalin ke ujian ini. */
export default function QuestionImportModal({ exam, onClose, onImported }) {
  const [rows, setRows] = useState([]);
  const [sourceExams, setSourceExams] = useState([]);
  const [filters, setFilters] = useState({ keyword: "", source_exam_id: "", type: "" });
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { pageRows, pagination, onPageChange } = useClientPagination(rows, 10);

  const setFilter = (name, value) => setFilters((prev) => ({ ...prev, [name]: value }));

  useEffect(() => {
    // active: jawaban filter lama tidak boleh menimpa filter yang sedang dipilih
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await getQuestionSources(exam.id, filters);
        if (!active) return;
        setRows(res.data.data || []);
        setSourceExams(res.data.exams || []);
        onPageChange(1);
        setError("");
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, "Gagal memuat soal lama."));
      } finally {
        if (active) setLoading(false);
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [exam.id, filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await importQuestions(exam.id, selected);
      onImported(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Gagal menyalin soal."));
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open
      onClose={saving ? undefined : onClose}
      title="Ambil soal lama"
      description={`Soal dari ujian lain pada ${exam.subject_name}. Salinannya bisa diedit tanpa mengubah aslinya.`}
      icon={History}
      iconClass="bg-purple-50 text-purple-600"
      maxWidth="max-w-3xl"
      footer={
        <>
          {error && <p className="mr-auto text-sm font-semibold text-rose-600">{error}</p>}
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 text-sm font-bold text-gray-600 cursor-pointer">Batal</button>
          <button type="button" onClick={submit} disabled={saving || selected.length === 0} className="px-5 py-2 rounded-xl text-sm font-bold bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50 cursor-pointer">
            {saving ? "Menyalin..." : `Salin ${selected.length} soal terpilih`}
          </button>
        </>
      }
    >
      <div className="flex flex-wrap gap-2 mb-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input aria-label="Cari soal" value={filters.keyword} onChange={(e) => setFilter("keyword", e.target.value)} placeholder="Cari teks soal..." className={`${fieldClass} w-full pl-9`} />
        </div>
        <select aria-label="Ujian asal" value={filters.source_exam_id} onChange={(e) => setFilter("source_exam_id", e.target.value)} className={`${fieldClass} max-w-[220px]`}>
          <option value="">Semua ujian</option>
          {sourceExams.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
        </select>
        <select aria-label="Tipe soal" value={filters.type} onChange={(e) => setFilter("type", e.target.value)} className={fieldClass}>
          <option value="">Semua tipe</option>
          {Object.entries(TYPE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3 animate-pulse">{[...Array(3)].map((_, i) => <div key={i} className="h-20 rounded-2xl bg-slate-100" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState card title="Tidak ada soal" description="Belum ada soal pada ujian lain bermapel sama, atau tidak ada yang cocok dengan saringan." />
      ) : (
        <div className="space-y-2">
          {pageRows.map((q) => (
            <label key={q.id} className={`flex gap-3 p-3 rounded-2xl border ${q.already_added ? "bg-gray-50 border-dashed border-gray-200 opacity-70" : selected.includes(q.id) ? "border-purple-400 bg-purple-50/40 cursor-pointer" : "border-gray-200 cursor-pointer"}`}>
              <input type="checkbox" className="mt-1 rounded" disabled={q.already_added} checked={selected.includes(q.id)} onChange={() => toggle(q.id)} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900 whitespace-pre-line">{q.question}</p>
                {q.question_type === "MULTIPLE_CHOICE" && (
                  <p className="mt-1 text-xs text-gray-600">
                    {["a", "b", "c", "d", "e"].filter((k) => q[`option_${k}`]).map((k) => (
                      <span key={k} className={`mr-3 ${q.correct_answer === k.toUpperCase() ? "font-bold text-green-700" : ""}`}>{k.toUpperCase()}. {q[`option_${k}`]}</span>
                    ))}
                  </p>
                )}
                {answerText(q) && <p className="mt-1 text-xs font-bold text-green-700">Kunci: {answerText(q)}</p>}
                <p className="mt-1 text-[11px] font-bold text-gray-400">
                  {TYPE_LABEL[q.question_type]} · {q.score} poin · dari "{q.source_exam_title}"
                  {q.other_count > 0 && ` (dan ${q.other_count} ujian lain)`}
                  {q.already_added && <span className="text-purple-600"> · sudah ada di ujian ini</span>}
                </p>
              </div>
            </label>
          ))}
          <TablePagination pagination={pagination} onPageChange={onPageChange} label="soal" />
        </div>
      )}
    </ModalShell>
  );
}
