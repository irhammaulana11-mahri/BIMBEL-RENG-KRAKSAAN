import { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Search, Layers, CheckCircle, XCircle } from "lucide-react";
import EducationLevelTable from "../../../components/admin/master/education-level/EducationLevelTable";
import EducationLevelModal from "../../../components/admin/master/education-level/EducationLevelModal";
import PremiumStatCard from "../../../components/ui/StatCard"
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import RefreshButton from "../../../components/ui/RefreshButton";
import {
  getEducationLevels,
  createEducationLevel,
  updateEducationLevel,
  toggleEducationLevelStatus
} from "../../../services/admin/educationLevelService";
import { DEFAULT_EDUCATIONLEVEL_FILTER } from "../../../components/constants/educationLevel.constants";
import { filterLevels, groupByJenjang, openedByFilter } from "../../../utils/educationLevel";


export default function EducationLevelPage() {
  const [levels, setLevels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedData, setSelectedData] = useState(null);
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [filters, setFilters] = useState(DEFAULT_EDUCATIONLEVEL_FILTER);
  // Jenjang yang sedang dibuka; kosong = semua tertutup
  const [expanded, setExpanded] = useState(() => new Set());

  const toggleGroup = useCallback((jenjang) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(jenjang)) next.add(jenjang);
      return next;
    });
  }, []);

  const statistics = {
    total: levels.length,
    active: levels.filter((s) => s.is_active === true).length,
    inactive: levels.filter((s) => s.is_active === false).length,
  };

  const groups = useMemo(() => groupByJenjang(filterLevels(levels, filters)), [levels, filters]);

  const updateFilter = (field, value) => {
    const next = { ...filters, [field]: value };
    setFilters(next);
    setExpanded(openedByFilter(levels, next));
  };

  // Semua data dimuat sekaligus (200 = batas per_page API) supaya satu jenjang tidak terpotong halaman
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getEducationLevels({ perPage: 200 });
      setLevels(response.data.data);
    } catch (err) {
      console.error(err);
      showError("Gagal memuat data jenjang.");
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    loadData();
  }, [loadData]);


  const handleRefresh = () => {
    loadData();
  };


  const handleAdd = () => {
    setSelectedData(null);
    setModalOpen(true);
  };

  const handleEdit = (item) => {
    setSelectedData(item);
    setModalOpen(true);
  };

  const handleSubmit = async (form) => {
      try {
        setLoading(true);
        if (selectedData) {
            await updateEducationLevel(selectedData.id, form);
            showSuccess("Berhasil Memperbaharui Data Jenjang dan Tingkatan.");
        } else {
            await createEducationLevel(form);
            showSuccess("Berhasil Membuat Data Jenjang dan Tingkatan.");
        }
        setModalOpen(false);
        await loadData();
      } catch (_err) {
        showError("Gagal Membuat/Memperbarui Data Jenjang dan Tingkatan");
      } finally {
        setLoading(false);
      }
    };
  

  const handleToggleStatus = async (item) => {
    // Validasi Frontend agar user tidak perlu menunggu respon error dari server
    if (item.is_active) {
      const { subjects, packages, classes } = item.usage_count;
      if (subjects > 0 || packages > 0 || classes > 0) {
        showError(`Jenjang ini masih digunakan oleh ${subjects} mata pelajaran, ${packages} paket, ${classes} kelas. Tidak dapat dinonaktifkan.`);
        return; // Hentikan eksekusi
      }
    }

    try {
      await toggleEducationLevelStatus(item.id);
      showSuccess(`Status ${item.display_name} berhasil ${item.is_active ? 'dinonaktifkan' : 'diaktifkan'}.`);
      loadData();
    } catch (err) {
      showError(err.response?.data?.message || "Gagal mengubah status.");
    }
  };

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast {...toast} onClose={hideToast} />

      <PageHeader
        title="Jenjang & Tingkatan Kelas"
        description="Kelola daftar jenjang dan tingkatan kelas pendidikan."
        actions={
          <Button onClick={handleAdd} className="self-start md:self-auto shrink-0">
            <Plus size={16} /> Tambah Jenjang
          </Button>
        }
      />

      {/* Row Kartu Statistik */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <PremiumStatCard title="Total Tingkat" value={statistics.total} desc="Seluruh jenjang terdaftar" icon={Layers} colorClass="bg-slate-50 text-slate-600" />
        <PremiumStatCard title="Aktif" value={statistics.active} desc="Dapat dipakai Mapel & Kelas" icon={CheckCircle} colorClass="bg-green-50 text-green-700" />
        <PremiumStatCard title="Nonaktif" value={statistics.inactive} desc="Disembunyikan dari pilihan" icon={XCircle} colorClass="bg-red-50 text-red-700" />
      </div>

      {/* Toolbars */}
      <div className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* SISI KIRI */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1">

          <div className="relative flex-1 min-w-[180px] max-w-md">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={filters.keyword || ""}
              onChange={(e) => updateFilter("keyword", e.target.value)}
              placeholder="Cari Kode / Jenjang..."
              className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-sm font-medium text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all shadow-2xs"
            />
          </div>

          <div className="hidden sm:block h-6 w-px bg-slate-200 my-auto" />
            <select
              value={filters.status || ""}
              onChange={(e) => updateFilter("status", e.target.value)}
              className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all shadow-2xs cursor-pointer"
            >
              <option value="">Semua Status</option>
              <option value="1">Aktif</option>
              <option value="0">Nonaktif</option>
            </select>
        </div>

          {/* SISI KANAN: UTILITY BUTTONS (Reset & Refresh) */}
        <div className="flex items-center gap-2 border-t lg:border-t-0 pt-2 lg:pt-0 border-slate-200/70 justify-end">
          <RefreshButton onClick={handleRefresh} loading={loading} />
        </div>
      </div>

      <EducationLevelTable 
        groups={groups}
        loading={loading}
        expanded={expanded}
        onToggleGroup={toggleGroup}
        onExpandAll={() => setExpanded(new Set(groups.map((g) => g.jenjang)))}
        onCollapseAll={() => setExpanded(new Set())}
        onEdit={handleEdit}
        onToggleStatus={handleToggleStatus}
      />

      <EducationLevelModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        data={selectedData}
        onSubmit={handleSubmit}
      />
    </div>
  );
}