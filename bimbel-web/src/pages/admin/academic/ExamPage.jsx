import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, ClipboardCheck, Send, PenLine } from "lucide-react";
import ExamTable from "../../../components/admin/academic/exam/ExamTable";
import ExamModal from "../../../components/admin/academic/exam/ExamModal";
import QuestionManager from "../../../components/admin/academic/exam/QuestionManager";
import ExamResultList from "../../../components/admin/academic/exam/ExamResultList";
import ConfirmationModal from "../../../components/ui/confirmation/ConfirmationModal";
import Toast from "../../../components/ui/Toast";
import RefreshButton from "../../../components/ui/RefreshButton";
import { useToast } from "../../../hooks/useToast";
import { getSubjects } from "@/services/admin/subjectService";
import {
  getExams, getExam, createExam, updateExam, deleteExam, changeExamStatus, getApiErrorMessage,
} from "@/services/exam/examService";
import PremiumStatCard from "../../../components/ui/StatCard";
import TablePagination from "@/components/ui/table/TablePagination";


const STATUS_ACTION = {
  PUBLISHED: { title: "Terbitkan Ujian?", message: "Ujian yang terbit dapat dipilih tentor di sesi KBM dan dikerjakan siswa sesuai jadwal.", variant: "success" },
  ARCHIVED: { title: "Arsipkan Ujian?", message: "Ujian yang diarsipkan tidak dapat dipilih lagi untuk sesi maupun dikerjakan siswa. Hasil yang ada tetap tersimpan.", variant: "warning" },
};

export default function ExamPage() {
  const [exams, setExams] = useState([]);
  const [summary, setSummary] = useState({ total: 0, published: 0, pending: 0 });
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1 });
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedExam, setSelectedExam] = useState(null);
  const [confirmConfig, setConfirmConfig] = useState({ open: false });
  const { toast, showSuccess, showError, hideToast } = useToast();

  // State Pencarian & Filter
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  // Tautan dashboard ?perlu=nilai: hanya ujian yang punya essay menunggu dinilai
  const [searchParams, setSearchParams] = useSearchParams();
  const [needsGrading, setNeedsGrading] = useState(() => searchParams.get("perlu") === "nilai");

  // State Kontrol Sub-Halaman
  const [viewMode, setViewMode] = useState("list");
  const [currentExamTarget, setCurrentExamTarget] = useState(null);

  const fetchExams = async () => {
    try {
      const res = await getExams({ keyword: search, subject_id: subjectFilter, status: statusFilter, needs_grading: needsGrading ? 1 : undefined, page, per_page: perPage });
      setExams(res.data.data || []);
      setSummary(res.data.summary || {});
      setPagination(res.data.meta || { current_page: 1, last_page: 1 });
    } catch (err) {
      showError(getApiErrorMessage(err, "Gagal memuat data ujian."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getSubjects({ perPage: 100 }).then(res => setSubjects(res.data?.data || [])).catch(() => {});
  }, []);

  // Tautan dari drawer mapel: ?questions=<exam_id> buka kelola soal, ?create=<subject_id> buka form ujian baru
  const [defaultSubjectId, setDefaultSubjectId] = useState("");
  useEffect(() => {
    const examId = searchParams.get("questions");
    const createFor = searchParams.get("create");
    if (examId) {
      getExam(examId)
        .then(res => { setCurrentExamTarget(res.data.data || res.data); setViewMode("questions"); })
        .catch(() => showError("Ujian tidak ditemukan."));
    } else if (createFor) {
      setDefaultSubjectId(createFor);
      setSelectedExam(null);
      setModalOpen(true);
    }
    if (examId || createFor) setSearchParams({}, { replace: true });
  }, [searchParams]);

  useEffect(() => {
    if (viewMode !== "list") return;
    const timer = setTimeout(fetchExams, 300);
    return () => clearTimeout(timer);
  }, [search, subjectFilter, statusFilter, needsGrading, page, perPage, viewMode]);

  const handleAdd = () => {
    setSelectedExam(null);
    setModalOpen(true);
  };

  const handleEdit = (exam) => {
    setSelectedExam(exam);
    setModalOpen(true);
  };

  // Dipanggil ExamModal; error dilempar kembali agar modal menampilkannya
  const handleSubmit = async (formData) => {
    if (selectedExam) await updateExam(selectedExam.id, formData);
    else await createExam(formData);
    setModalOpen(false);
    showSuccess(selectedExam ? "Ujian berhasil diperbarui." : "Ujian berhasil dibuat. Tambahkan soal lalu terbitkan.");
    fetchExams();
  };

  const runAction = async (action, successMessage) => {
    setConfirmConfig({ open: false });
    try {
      await action();
      showSuccess(successMessage);
      fetchExams();
    } catch (err) {
      showError(getApiErrorMessage(err, "Aksi gagal dijalankan."));
    }
  };

  const handleDelete = (exam) => {
    setConfirmConfig({
      open: true,
      title: "Hapus Ujian?",
      message: `"${exam.title}" beserta seluruh soalnya akan dihapus. Ujian yang sudah dikerjakan siswa tidak dapat dihapus.`,
      variant: "danger",
      onConfirm: () => runAction(() => deleteExam(exam.id), "Ujian berhasil dihapus."),
    });
  };

  const handleChangeStatus = (exam, status) => {
    setConfirmConfig({
      open: true,
      ...STATUS_ACTION[status],
      onConfirm: () => runAction(() => changeExamStatus(exam.id, status), "Status ujian diperbarui."),
    });
  };

  if (viewMode === "questions") {
    return <QuestionManager exam={currentExamTarget} onBack={() => setViewMode("list")} />;
  }

  if (viewMode === "results") {
    return <ExamResultList exam={currentExamTarget} onBack={() => setViewMode("list")} />;
  }

  return (
    <div className="page-card animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />
      
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-black text-gray-950 tracking-tight">Manajemen Ujian</h1>
            <p className="text-gray-500">Kelola master ujian, bank soal, dan penilaian hasil ujian online siswa</p>
          </div>
          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <RefreshButton onClick={() => { setLoading(true); fetchExams(); }} loading={loading} />
            <button
              onClick={handleAdd}
              className="flex items-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-colors shadow-xs"
            >
              <Plus className="w-5 h-5" />
              Buat Ujian Baru
            </button>
          </div>
        </div>

        {/* Row Kumpulan Stat Cards (Standar Baru) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
          <PremiumStatCard title="Total Bank Ujian" value={summary.total ?? 0} desc="Seluruh ujian yang dibuat" icon={ClipboardCheck} colorClass="bg-slate-50 text-slate-600" />
          <PremiumStatCard title="Ujian Terbit" value={summary.published ?? 0} desc="Siap dipakai di sesi / jadwal" icon={Send} colorClass="bg-green-50 text-green-700" />
          <PremiumStatCard title="Menunggu Nilai Essay" value={summary.pending ?? 0} desc="Hasil siswa yang perlu dinilai" icon={PenLine} colorClass="bg-amber-50 text-amber-700" />
        </div>

        {/* Filter & Table Container */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-6 border-b border-gray-100 bg-gray-50/30">
            <div className="relative w-full sm:w-72">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-gray-400">
                <Search className="w-4 h-4" />
              </span>
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Cari judul kuis/ujian..."
                className="w-full rounded-xl border pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 bg-white"
              />
            </div>

            <div className="flex flex-wrap gap-3 justify-end shrink-0">
              <button type="button" aria-pressed={needsGrading} onClick={() => { setNeedsGrading(!needsGrading); setPage(1); }}
                className={`px-4 py-2.5 rounded-xl border text-sm font-bold flex items-center gap-2 cursor-pointer ${needsGrading ? "bg-blue-600 border-blue-600 text-white" : "bg-white text-gray-600"}`}>
                Perlu dinilai
                <span className={`px-1.5 rounded-full text-[10px] ${summary.pending ? "bg-rose-500 text-white" : "bg-gray-100 text-gray-500"}`} title="Jawaban essay menunggu">{summary.pending ?? 0}</span>
              </button>
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="rounded-xl border px-4 py-2.5 bg-white text-sm text-gray-700 font-medium focus:outline-none focus:border-blue-500"
              >
                <option value="">Semua Status</option>
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Terbit</option>
                <option value="ARCHIVED">Arsip</option>
              </select>
              <select
                value={subjectFilter}
                onChange={(e) => { setSubjectFilter(e.target.value); setPage(1); }}
                className="rounded-xl border px-4 py-2.5 bg-white text-sm text-gray-700 font-medium focus:outline-none focus:border-blue-500"
              >
                <option value="">Semua Mata Pelajaran</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">{[...Array(3)].map((_, i) => <div key={i} className="h-16 rounded-xl bg-slate-100" />)}</div>
          ) : (
            <ExamTable
              data={exams}
              {...(needsGrading && { emptyTitle: "Tidak ada yang perlu dinilai", emptyDescription: "Semua jawaban essay sudah dinilai." })}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onChangeStatus={handleChangeStatus}
              onManageQuestions={(exam) => { setCurrentExamTarget(exam); setViewMode("questions"); }}
              onViewResults={(exam) => { setCurrentExamTarget(exam); setViewMode("results"); }}
            />
          )}

          <TablePagination
        pagination={{ page: pagination.current_page || 1, lastPage: pagination.last_page || 1, perPage, total: pagination.total || 0, from: pagination.from || 0, to: pagination.to || 0 }}
        onPageChange={(target, newPerPage) => { if (newPerPage) setPerPage(newPerPage); setPage(target); }}
        label="data"
      />
        </div>

        <ExamModal open={modalOpen} onClose={() => { setModalOpen(false); setDefaultSubjectId(""); }} data={selectedExam} onSubmit={handleSubmit} defaultSubjectId={defaultSubjectId} />

        <ConfirmationModal
          open={confirmConfig.open}
          title={confirmConfig.title}
          message={confirmConfig.message}
          variant={confirmConfig.variant}
          onConfirm={confirmConfig.onConfirm}
          onClose={() => setConfirmConfig({ open: false })}
        />
      </div>
  );
}
