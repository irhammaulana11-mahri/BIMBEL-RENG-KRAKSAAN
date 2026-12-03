import { useEffect, useState, useCallback, useMemo } from "react";
import { getApiErrorMessage } from "@/utils/apiError";
import { useNavigate } from "react-router-dom";
import { Search, UserCheck, UserX, Users, Plus,RotateCcw,RefreshCw, } from "lucide-react";
import StudentModal from "../../../components/admin/master/student/StudentModal";
import StudentPreview from "../../../components/admin/master/student/StudentPreview";
import StudentTable from "../../../components/admin/master/student/StudentTable";
import PremiumStatCard from "../../../components/ui/StatCard";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import {getStudents, updateStudent, toggleStudentStatus} from "../../../services/admin/studentService";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import useDebounce from "@/hooks/useDebounce";
import { DEFAULT_LEAD_FILTER } from "../../../components/constants/student.constants";
import { useConfirm } from "@/components/ui/confirmation";
import { CONFIRM_PRESETS } from "@/components/ui/confirmation/constants";


export default function StudentPage() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [previewStudent, setPreviewStudent] = useState(null);
  const [filters, setFilters] = useState(DEFAULT_LEAD_FILTER);
  const keyword = useDebounce(filters.keyword, 500);
  const confirm = useConfirm();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const navigate = useNavigate();

  // State Pagination Dinamis
  const [pagination, setPagination] = useState({
    page: 1,
    perPage: 10,
    from: 0,
    to: 0,
    total: 0,
    lastPage: 1,
  });

  const statistics = {
    totalStudents : students.length,
    activeStudents : students.filter((s) => s.is_active === true).length,
    inactiveStudents : students.filter((s) => s.is_active === false).length,
  };
    

  // Handler Aksi Tambah Murid Baru
  const handleAddStudent = () => {
    navigate("/admin/students/new");
  };


  const updateFilter = useCallback((field, value) => {
      setFilters((prev) => ({
          ...prev,
          [field]: value,
      }));
    }, []);



  const query = useMemo(() => ({
      keyword,
      status: filters.status,
      education_level: filters.education_level,
      page: pagination.page,
      perPage: pagination.perPage,
    }), [keyword,filters.status,filters.education_level,pagination.page,pagination.perPage,]);
  

  // 1. Memuat Data dari API
  const loadData = useCallback(async (params = query) => {
    try {
      setLoading(true);
      const response = await getStudents(params);

      const {data,meta} = response.data;
      setStudents(data);
      setPagination(prev => ({
          ...prev,
          page: meta.current_page,
          from: meta.from,
          to: meta.to,
          total: meta.total,
          lastPage: meta.last_page,
          perPage: meta.per_page,
      }));
    } catch (err) {
      console.error(err);
      showError("Gagal Memuat Data Murid.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    loadData();
  }, [loadData]);


  // Reset Filter ke Default
  const handleResetFilter = () => {
    setFilters(DEFAULT_LEAD_FILTER);
    setPagination((prev) => ({
        ...prev,
        page: 1,
    }));
  };


  useEffect(() => {
    setPagination((prev) => {
        if (prev.page === 1) return prev;
        return {
            ...prev,
            page: 1,
        };
    });
  }, [keyword,filters.status,filters.education_level]); 

  const handleRefresh = () => {
    loadData();
  };
  

  const handleEdit = (item) => {
    setSelectedStudent(item);
    setModalOpen(true);
  };

  const handleView = (student) => {
    setPreviewStudent(student);
  };

  
  const handleSubmit = async (form) => {
    try {
      setLoading(true);
      if (selectedStudent) await updateStudent(selectedStudent.id, form);
        await loadData();
        setModalOpen(false);
        showSuccess("Berhasil Memperbarui Data Murid");
    } catch (_err) {
      showError("Gagal Memperbarui Data Murid");
    } finally {
      setLoading(false);
    }
  };

  // Murid tidak dihapus permanen agar riwayat absensi, nilai, dan tagihan tetap utuh
  const handleToggleStatus = async (student) => {
      const deactivate = student.is_active;
      const ok = await confirm.confirm({
        ...(deactivate ? CONFIRM_PRESETS.DEACTIVATE : CONFIRM_PRESETS.ACTIVATE),
        title: deactivate ? "Nonaktifkan Murid" : "Aktifkan Murid",
        message: deactivate
          ? `${student.full_name} tidak akan tampil saat memilih siswa untuk kelas baru. Riwayat belajarnya tetap tersimpan.`
          : `${student.full_name} akan diaktifkan kembali.`,
      });

      if (!ok) return;

      try {
        confirm.setLoading(true);
        await toggleStudentStatus(student.id);
        showSuccess(deactivate ? "Murid dinonaktifkan." : "Murid diaktifkan kembali.");
        await loadData();
      } catch (err) {
        showError(getApiErrorMessage(err, "Gagal mengubah status murid."));
      } finally {
        confirm.setLoading(false);
      }
    };

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast {...toast} onClose={hideToast} />

      <PageHeader
        title="Manajemen Murid"
        description="Pengaturan kelas, jadwal belajar dan paket dilakukan melalui modul Akademik."
        action={
          <Button onClick={handleAddStudent} className="self-start md:self-auto shrink-0">
            <Plus className="w-4 h-4" /> Daftarkan Murid Baru
          </Button>
        }
      />

      {/* Row Kartu Statistik */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <PremiumStatCard title="Total Murid" value={statistics.totalStudents} desc="Terdaftar di Halaman Ini" icon={Users} colorClass="bg-slate-50 text-slate-600" />
        <PremiumStatCard title="Murid Aktif" value={statistics.activeStudents} desc="Mengikuti Kegiatan Belajar" icon={UserCheck} colorClass="bg-green-50 text-green-700" />
        <PremiumStatCard title="Murid Nonaktif" value={statistics.inactiveStudents} desc="Cuti / Paket Habis" icon={UserX} colorClass="bg-red-50 text-red-700" />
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
              placeholder="Cari nama murid / wali - orang tua..."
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
              <option value="0">Non-Aktif</option>
            </select>
            <select
              value={filters.education_level || ""}
              onChange={(e) => updateFilter("education_level", e.target.value)}
              className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all shadow-2xs cursor-pointer"
            >
              <option value="">Semua Jenjang</option>
              <option value="TK">TK</option>
              <option value="SD">SD</option>
              <option value="SMP">SMP</option>
              <option value="SMA">SMA</option>
            </select>
        </div>

          {/* SISI KANAN: UTILITY BUTTONS (Reset & Refresh) */}
        <div className="flex items-center gap-2 border-t lg:border-t-0 pt-2 lg:pt-0 border-slate-200/70 justify-end">
          {/* Tombol Reset */}
          <button
            type="button"
            onClick={handleResetFilter}
            className="p-2 text-slate-500 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-2xs cursor-pointer"
            title="Reset Seluruh Filter"
          >
            <RotateCcw size={16} />
          </button>

          {/* Tombol Refresh */}
          <Button
            type="button"
            size="sm"
            onClick={handleRefresh}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

        {/* Render Tabel Standar Baru */}
        {/* Tabel */}
        <StudentTable 
          students={students}
          loading={loading}
          pagination={pagination}
          onPageChange={(page, perPage) =>
              setPagination((prev) => ({
                  ...prev,
                  page,
                  ...(perPage ? { perPage } : {}),
              }))
          }
          onPreview={handleView}
          onEdit={handleEdit}
          onToggleStatus={handleToggleStatus}/>
  

      <StudentModal 
          open={modalOpen} 
          onClose={() => setModalOpen(false)} 
          data={selectedStudent} 
          onSubmit={handleSubmit} 
          loading={loading} />

      <StudentPreview 
          student={previewStudent} 
          onClose={() => setPreviewStudent(null)}
          onChanged={loadData} />
    </div>
  );
}