import { useEffect, useState, useMemo, useCallback } from "react";
import { Layers, Laptop, Home, Building2, Plus, Search, School } from "lucide-react";
import PremiumStatCard from "../../../components/ui/StatCard";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import RefreshButton from "../../../components/ui/RefreshButton";
import ClassTable from "../../../components/admin/academic/classes/ClassTable";
import ClassPreview from "../../../components/admin/academic/classes/ClassPreview";
import ClassWizardModal from "../../../components/admin/academic/classes/ClassWizardModal";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import useDebounce from "@/hooks/useDebounce";
import { useConfirm } from "@/components/ui/confirmation";
import { getApiErrorMessage } from "@/utils/apiError";
import {
  getClasses, getClass, updateClass, createClass, getClassSummary,
  toggleClassStatus, updateClassProgressStatus, duplicateClass,
} from "../../../services/academic/classService";
import { getEducationLevels } from "../../../services/admin/educationLevelService";
import { DEFAULT_CLASS_FILTER } from "../../../components/constants/class.constants";

const FILTER_SELECT = "border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 shadow-2xs cursor-pointer";

export default function ClassPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(false);
  
  const [summary, setSummary] = useState({ total: 0, reguler: 0, private: 0, online: 0 });
  const [formTarget, setFormTarget] = useState(null); // { classData, step } bila wizard terbuka
  const [jenjangOptions, setJenjangOptions] = useState([]);
  const [previewClass, setPreviewClass] = useState(null);
  
  const { toast, showSuccess, showError, hideToast } = useToast();
  const confirm = useConfirm();
  const [filters, setFilters] = useState(DEFAULT_CLASS_FILTER);
  const keyword = useDebounce(filters.keyword, 500);
  
  const [pagination, setPagination] = useState({
      page: 1, perPage: 10, from: 0, to: 0, total: 0, lastPage: 1,
  });

  const query = useMemo(() => ({
    keyword,
    status_active: filters.status,
    class_type: filters.class_type,
    progress: filters.progress,
    education_level: filters.education_level,
    page: pagination.page,
    perPage: pagination.perPage,
  }), [keyword, filters.class_type, filters.progress, filters.education_level, filters.status, pagination.page, pagination.perPage]);

  const loadSummary = useCallback(async () => {
    try {
      const summaryData = await getClassSummary();
      if (summaryData) setSummary(summaryData);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadData = useCallback(async (params = query) => {
    try {
      setLoading(true);
      const response = await getClasses(params);
      const { data, meta } = response.data;
      setClasses(data);
      setPagination(prev => ({
        ...prev,
        page: meta.current_page,
        from: meta.from,
        to: meta.to,
        total: meta.total,
        lastPage: meta.last_page,
        perPage: meta.per_page,
      }));
    } catch (_err) {
      showError("Gagal memuat data kelas.");
    } finally {
      setLoading(false);
    }
  }, [query, showError]);

  useEffect(() => {
    loadData();
    loadSummary();
    getEducationLevels({ perPage: 100 })
      .then((res) => setJenjangOptions([...new Set((res.data?.data || []).map((l) => l.education_level).filter(Boolean))]))
      .catch(console.error);
  }, []);

  useEffect(() => {
    loadData();
  }, [query]);

  const handleRefreshAll = async () => {
    await Promise.all([loadData(), loadSummary()]);
  };

  const setFilter = (values) => {
    setFilters((prev) => ({ ...prev, ...values }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  // Panel detail yang sedang terbuka ikut diperbarui setelah kelasnya berubah
  const refreshPreview = async (id) => {
    if (!id || previewClass?.id !== id) return;
    try {
      const response = await getClass(id);
      setPreviewClass(response.data);
    } catch (_err) {
      setPreviewClass(null);
    }
  };

  const openForm = (classData = null, step = 1) => setFormTarget({ classData, step });

  // Galat dilempar ke form agar pesannya muncul di isian
  const handleSubmit = async (payload) => {
    const id = formTarget.classData?.id;
    if (id) await updateClass(id, payload);
    else await createClass(payload);

    showSuccess(id ? "Berhasil memperbarui data kelas." : "Berhasil membuat kelas baru.");
    setFormTarget(null);
    await Promise.all([handleRefreshAll(), refreshPreview(id)]);
  };

  const confirmThen = async (options, action, success, failure) => {
    if (!(await confirm.confirm(options))) return;
    try {
      confirm.setLoading(true);
      await action();
      showSuccess(success);
      await handleRefreshAll();
    } catch (err) {
      showError(getApiErrorMessage(err, failure));
    } finally {
      confirm.setLoading(false);
    }
  };

  const handleToggleStatus = (item) => {
    const active = item.is_active ?? true;
    return confirmThen(
      {
        title: active ? "Nonaktifkan Kelas" : "Aktifkan Kelas",
        message: active ? `Kelas "${item.name}" tidak akan ikut dibuatkan tagihan selama nonaktif. Lanjutkan?` : `Aktifkan kelas "${item.name}"?`,
        confirmText: active ? "Ya, Nonaktifkan" : "Ya, Aktifkan",
      },
      () => toggleClassStatus(item.id),
      "Status keaktifan kelas berhasil diubah.",
      "Gagal mengubah status keaktifan kelas."
    );
  };

  const handleDuplicate = (item) =>
    confirmThen(
      { title: "Duplikasi Kelas", message: `Buat salinan "${item.name}" beserta mapel dan tentornya? Siswa tidak ikut disalin.`, confirmText: "Ya, Duplikasi" },
      () => duplicateClass(item.id),
      `Kelas "${item.name}" berhasil diduplikasi.`,
      "Gagal menduplikasi kelas."
    );

  const handleChangeProgressStatus = (item, status) => {
    const finishing = status === "SELESAI";
    return confirmThen(
      {
        title: finishing ? "Tandai Kelas Selesai" : "Jalankan Kelas Lagi",
        message: finishing
          ? `Kelas "${item.name}" tidak akan ditagih lagi, kecuali untuk bulan yang masih ada pertemuan selesainya. Lanjutkan?`
          : `Kelas "${item.name}" akan berjalan dan ditagih lagi. Lanjutkan?`,
        confirmText: finishing ? "Ya, Selesai" : "Ya, Jalankan",
      },
      () => updateClassProgressStatus(item.id, status),
      finishing ? "Kelas ditandai selesai." : "Kelas dijalankan lagi.",
      "Gagal mengubah status kelas."
    );
  };

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
        <Toast {...toast} onClose={hideToast} />

        <PageHeader
          icon={School}
          title="Manajemen Kelas"
          description="Kelola rombel belajar, mata pelajaran, tentor, dan siswa."
          action={
            <Button onClick={() => openForm()} className="self-start md:self-auto shrink-0">
              <Plus size={16} /> Tambah Kelas Baru
            </Button>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <PremiumStatCard title="Total Kelas" value={summary.total} desc="Terdaftar di Sistem" icon={Layers} colorClass="bg-slate-50 text-slate-600" />
          <PremiumStatCard title="Private" value={summary.private} desc="Privat Datang ke Rumah" icon={Home} colorClass="bg-blue-50 text-blue-600" />
          <PremiumStatCard title="Online" value={summary.online} desc="Kelas Daring / Zoom" icon={Laptop} colorClass="bg-purple-50 text-purple-600" />
          <PremiumStatCard title="Reguler" value={summary.reguler} desc="Tatap Muka di Gedung Bimbel" icon={Building2} colorClass="bg-emerald-50 text-emerald-600" />
        </div>

        <div className="bg-slate-50/80 p-3.5 border border-slate-200/80 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="text" placeholder="Cari nama kelas..." value={filters.keyword || ""} onChange={(e) => setFilter({ keyword: e.target.value })} className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-sm font-medium text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 shadow-2xs" />
            </div>

            <div className="hidden sm:block h-6 w-px bg-slate-200 my-auto" />
            <select aria-label="Jenis kelas" value={filters.class_type || ""} onChange={(e) => setFilter({ class_type: e.target.value })} className={FILTER_SELECT}>
              <option value="">Semua Jenis</option>
              <option value="REGULER">Reguler</option>
              <option value="PRIVATE">Private</option>
              <option value="ONLINE">Online</option>
            </select>
            <select aria-label="Jenjang" value={filters.education_level || ""} onChange={(e) => setFilter({ education_level: e.target.value })} className={FILTER_SELECT}>
              <option value="">Semua Jenjang</option>
              {jenjangOptions.map((j) => <option key={j} value={j}>{j}</option>)}
            </select>
            <select aria-label="Progres kelas" value={filters.progress || ""} onChange={(e) => setFilter({ progress: e.target.value })} className={FILTER_SELECT}>
              <option value="">Semua Progres</option>
              <option value="running">Berjalan</option>
              <option value="finished">Selesai</option>
            </select>
          </div>

          <div className="flex items-center gap-2 border-t lg:border-t-0 pt-2 lg:pt-0 border-slate-200/70 justify-end">
            <RefreshButton onClick={handleRefreshAll} loading={loading} />
          </div>
        </div>

        <ClassTable 
          classes={classes}
          loading={loading}
          pagination={pagination}
          onPageChange={(page, perPage) => setPagination((prev) => ({ ...prev, page, ...(perPage ? { perPage } : {}) }))}
          onPreview={(item) => setPreviewClass(item)}
          onEdit={(item) => openForm(item)}
          onToggleStatus={handleToggleStatus}
          onDuplicate={handleDuplicate}
          onChangeProgressStatus={handleChangeProgressStatus}
        />

        <ClassPreview
          open={!!previewClass}
          classData={previewClass}
          onClose={() => setPreviewClass(null)}
          onEdit={openForm}
        />

        <ClassWizardModal
          open={!!formTarget}
          classData={formTarget?.classData}
          initialStep={formTarget?.step}
          onClose={() => setFormTarget(null)}
          onSubmit={handleSubmit}
        />
      </div>
  );
}