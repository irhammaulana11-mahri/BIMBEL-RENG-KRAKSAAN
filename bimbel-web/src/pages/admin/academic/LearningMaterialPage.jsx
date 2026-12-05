import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Search, BookOpen, CheckCircle2, FileWarning } from "lucide-react";
import Toast from "@/components/ui/Toast";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import RefreshButton from "@/components/ui/RefreshButton";
import SearchSelect from "@/components/ui/SearchSelect";
import StatCard from "@/components/ui/StatCard";
import { useConfirm } from "@/components/ui/confirmation";
import { useToast } from "@/hooks/useToast";
import MaterialEditorModal from "@/components/admin/academic/material/MaterialEditorModal";
import MaterialTable from "@/components/admin/academic/material/MaterialTable";
import { MATERIAL_TYPES } from "@/components/constants/material.constants";
import {
  getMaterials, getSubjectOptions, createMaterial, updateMaterial, toggleMaterialStatus, deleteMaterial, openMaterialProtectedPreview,
} from "@/services/academic/materialService";
import { getApiErrorMessage } from "@/utils/apiError";
import { subjectOptions, toPagination } from "@/utils/material";

const FILTER = "rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium bg-white focus:outline-none focus:border-brand-500";
const NO_FILTER = { keyword: "", subject_id: "", material_type: "", status: "" };

export default function LearningMaterialPage() {
  const confirm = useConfirm();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [summary, setSummary] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [query, setQuery] = useState({ ...NO_FILTER, page: 1, per_page: 10 });
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState({ open: false, material: null });
  const latest = useRef(0); // jawaban lama tidak boleh menimpa pencarian yang lebih baru

  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    try {
      const res = await getMaterials(query);
      if (request !== latest.current) return;
      const next = res.data.meta;
      // Halaman terakhir bisa habis setelah hapus
      if (next && next.current_page > next.last_page) return setQuery((q) => ({ ...q, page: next.last_page }));
      setRows(res.data.data || []);
      setMeta(next);
      setSummary(res.data.summary);
    } catch (err) {
      if (request === latest.current) showError(getApiErrorMessage(err, "Gagal memuat materi."));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    getSubjectOptions().then((res) => setSubjects(res.data.data || [])).catch(() => {});
  }, []);

  const setFilter = (patch) => setQuery((q) => ({ ...q, ...patch, page: 1 }));
  const filtered = Object.keys(NO_FILTER).some((key) => query[key]);

  // Dipanggil MaterialEditorModal; error dilempar kembali agar tampil di modal
  const handleSave = async (form) => {
    if (editor.material) await updateMaterial(editor.material.id, form);
    else await createMaterial(form);
    showSuccess(editor.material ? "Materi diperbarui." : "Materi ditambahkan.");
    setEditor({ open: false, material: null });
    load();
  };

  const handleToggle = async (m) => {
    try {
      await toggleMaterialStatus(m.id);
      showSuccess(m.is_active ? "Materi dinonaktifkan (tidak tampil ke siswa)." : "Materi diaktifkan.");
      load();
    } catch (err) {
      showError(getApiErrorMessage(err, "Gagal mengubah status materi."));
    }
  };

  const handleDelete = async (m) => {
    const ok = await confirm.delete({ title: "Hapus Materi?", message: `"${m.title}" beserta berkasnya akan dihapus permanen.` });
    if (!ok) return;
    try {
      await deleteMaterial(m.id);
      showSuccess("Materi dihapus.");
      load();
    } catch (err) {
      showError(getApiErrorMessage(err, "Gagal menghapus materi."));
    }
  };

  const openMaterial = (m) => {
    if (m.file_path) return openMaterialProtectedPreview(m);
    window.open(m.video_url || m.external_url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

      <PageHeader
        icon={BookOpen}
        title="Modul & Materi"
        description="Materi belajar semua mapel. Berkas tersimpan privat dan hanya dibuka tentor & siswa yang berhak."
        action={
          <>
            <RefreshButton onClick={load} loading={loading} />
            <Button onClick={() => setEditor({ open: true, material: null })}><Plus size={16} /> Tambah Materi</Button>
          </>
        }
      />

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard title="Total Materi" value={summary.total} desc={`${summary.active} aktif • ${summary.total - summary.active} nonaktif`} icon={BookOpen} colorClass="bg-blue-50 text-blue-700" />
          <StatCard title="Dipakai di Kelas" value={summary.used} desc="Pernah dibahas di sesi" icon={CheckCircle2} colorClass="bg-emerald-50 text-emerald-700" />
          <StatCard title="Tanpa Berkas" value={summary.without_content} desc={summary.without_content ? "Belum bisa dibuka siswa" : "Semua materi punya isi"} icon={FileWarning} colorClass="bg-amber-50 text-amber-700" />
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-3 p-3.5 bg-slate-50/80 border border-slate-200/80 rounded-2xl">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={query.keyword} onChange={(e) => setFilter({ keyword: e.target.value })} aria-label="Cari materi" placeholder="Cari judul materi atau bab..." className={`${FILTER} w-full pl-10`} />
        </div>
        <div className="lg:w-64">
          <SearchSelect
            value={query.subject_id}
            onChange={(subject_id) => setFilter({ subject_id })}
            options={[{ value: "", label: "Semua mapel" }, ...subjectOptions(subjects)]}
            placeholder="Semua mapel"
            className={`${FILTER} w-full`}
          />
        </div>
        <select aria-label="Jenis materi" value={query.material_type} onChange={(e) => setFilter({ material_type: e.target.value })} className={FILTER}>
          <option value="">Semua jenis</option>
          {Object.values(MATERIAL_TYPES).map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
        <select aria-label="Status materi" value={query.status} onChange={(e) => setFilter({ status: e.target.value })} className={FILTER}>
          <option value="">Semua status</option>
          <option value="true">Aktif</option>
          <option value="false">Nonaktif</option>
        </select>
      </div>

      <MaterialTable
        rows={rows}
        loading={loading}
        filtered={filtered}
        pagination={toPagination(meta)}
        onPageChange={(page, perPage) => setQuery((q) => ({ ...q, page, ...(perPage ? { per_page: perPage } : {}) }))}
        onOpen={openMaterial}
        onEdit={(material) => setEditor({ open: true, material })}
        onToggle={handleToggle}
        onDelete={handleDelete}
      />

      <MaterialEditorModal open={editor.open} material={editor.material} subjects={subjects} onClose={() => setEditor({ open: false, material: null })} onSubmit={handleSave} />
    </div>
  );
}
