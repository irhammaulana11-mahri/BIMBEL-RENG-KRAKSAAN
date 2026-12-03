import { useEffect, useState, useMemo, useCallback } from "react";
import { UserPlus, CheckCircle, Clock, AlertCircle, RefreshCw, Search, RotateCcw } from "lucide-react";
import { getLeads, deleteLead, convertLead } from "../../../services/admin/leadService";
import LeadDetailModal from "../../../components/admin/website/lead/LeadDetailModal";
import PremiumStatCard from "../../../components/ui/StatCard";
import LeadTable from "../../../components/admin/website/lead/LeadTable";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import { useConfirm } from "@/components/ui/confirmation";
import { formatDate } from "../../../components/utils/dateFormatter";
import useDebounce from "@/hooks/useDebounce";
import { DEFAULT_LEAD_FILTER } from "../../../components/constants/lead.constants";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";

export default function LeadPage() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [openModal, setOpenModal] = useState(false);  
  const { toast, showSuccess, showError, hideToast } = useToast();
  const confirm = useConfirm();
  const [periodType, setPeriodType] = useState("daily");
  const [selectedDate, setSelectedDate] = useState("");
  // State Filter Utama
  const [filters, setFilters] = useState(DEFAULT_LEAD_FILTER);
  const keyword = useDebounce(filters.keyword, 500);
  
  // State Pagination Dinamis
  const [pagination, setPagination] = useState({
    page: 1,
    perPage: 10,
    from: 0,
    to: 0,
    total: 0,
    lastPage: 1,
  });

  const [_summary, _setSummary] = useState({
    total: 0,
    new: 0,
    contacted: 0,
    registered: 0,
  });

  const updateFilter = useCallback((field, value) => {
    setFilters((prev) => ({
        ...prev,
        [field]: value,
    }));
  }, []);


  const handlePeriodChange = (period) => {
    setPeriodType(period);
    setSelectedDate("");
  };


  const handleDateChange = (value) => {

    setSelectedDate(value);

    updateFilter("period", periodType);
    updateFilter("date", value);

  };

  
  const query = useMemo(() => ({
    keyword,
    status: filters.status,
    period: filters.period,
    date: filters.date,
    page: pagination.page,
    perPage: pagination.perPage,
  }), [keyword,filters.status,filters.period,filters.date,pagination.page,pagination.perPage,]);


  // 1. Memuat Data dari API
  const loadData = useCallback(async (params = query) => {
    try {
      setLoading(true);
      const response = await getLeads(params);

      const {data,meta,summary: _summaryResp,} = response.data;
      setLeads(data);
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
      showError("Gagal memuat data lead.");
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
  }, [keyword,filters.status,filters.period,filters.date,filters.startDate,filters.endDate,]);

  // Kalkulasi Statistik StatCard
  const statistic = useMemo(() => ({
    totalLead: leads.length,
    newLead: leads.filter((x) => x.status === "NEW").length,
    contactedLead: leads.filter((x) => x.status === "CONTACTED").length,
    registeredLead: leads.filter((x) => x.status === "REGISTERED").length,
  }), [leads]);

  // Handler Aksi Table
  const handleView = (item) => {
    setSelected(item);
    setOpenModal(true);
  };

  const handleConvert = async (id) => {
    const ok = await confirm.activate({
      title: "Setujui Pendaftaran?",
      message: "Akun Parent akan dibuat, pastikan sudah callback parent."
    });

    if (!ok) return;

    try {
      confirm.setLoading(true);
      const response = await convertLead(id);
      showSuccess(`Akun berhasil dibuat. Password sementara : ${response.data.temporary_password}`);
      await loadData();
    } catch (err) {
      showError(err.response?.data?.message ?? "Gagal memproses persetujuan.");
    } finally {
      confirm.setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm.delete({
      title: "Hapus Data Lead",
      message: "Lead akan dihapus permanen."
    });

    if (!ok) return;

    try {
      confirm.setLoading(true);
      const response = await deleteLead(id);
      showSuccess(response.data?.message || "Data berhasil dihapus.");
      await loadData();
    } catch (err) {
      showError(err.response?.data?.message ?? "Gagal menghapus data.");
    } finally {
      confirm.setLoading(false);
    }
  };

  const handleRefresh = () => {
    loadData();
  };

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      {/* Toast Notification */}
      <Toast {...toast} onClose={hideToast} />

      <PageHeader
        title="Manajemen Calon Siswa (Leads)"
        description="Tinjau formulir masuk website, hubungi wali murid via WA, dan lakukan aktivasi akun master."
      />

      {/* 2. Row Kartu Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <PremiumStatCard title="Total Pengajuan" value={statistic.totalLead} desc="Masuk Seluruh Periode" icon={UserPlus} colorClass="bg-slate-50 text-slate-600" />
        <PremiumStatCard title="Antrean Baru (NEW)" value={statistic.newLead} desc="Perlu Segera Ditinjau" icon={Clock} colorClass="bg-blue-50 text-blue-600" />
        <PremiumStatCard title="Sudah Dihubungi" value={statistic.contactedLead} desc="Tahap Follow Up WA" icon={AlertCircle} colorClass="bg-amber-50 text-amber-600" />
        <PremiumStatCard title="Teraktivasi (Parent)" value={statistic.registeredLead} desc="Resmi Menjadi Murid" icon={CheckCircle} colorClass="bg-green-50 text-green-600" />
      </div>

      {/* 3. BARIS FILTER STANDARISASI */}
      <div className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        
        {/* SISI KIRI: SEARCH & MIKRO FILTER */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          
          {/* 1. Primary Input: Search Bar */}
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama wali atau murid..."
              value={filters.keyword || ""}
              onChange={(e) => updateFilter("keyword", e.target.value)}
              className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-sm font-medium text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all shadow-2xs"
            />
          </div>

          {/* Divider Halus */}
          <div className="hidden sm:block h-6 w-px bg-slate-200 my-auto" />

          {/* 2. Status Filter Dropdown */}
          <select
            value={filters.status || ""}
            onChange={(e) => updateFilter("status", e.target.value)}
            className="border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all shadow-2xs cursor-pointer"
          >
            <option value="">Semua Status</option>
            <option value="NEW">NEW (Baru)</option>
            <option value="CONTACTED">CONTACTED</option>
            <option value="REGISTERED">REGISTERED</option>
          </select>

          {/* 3. Segmented Toggle Periode + Date Picker */}
          <div className="flex flex-wrap items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex bg-slate-100 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => handlePeriodChange("daily")}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    periodType === "daily"
                        ? "bg-white text-brand-600 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                }`}
            >
                Harian
            </button>

            <button
                type="button"
                onClick={() => handlePeriodChange("monthly")}
                className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    periodType === "monthly"
                        ? "bg-white text-brand-600 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                }`}
            >
                Bulanan
            </button>

            </div>
            {periodType === "daily" ? (
              <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:border-brand-500"
              />
            ) : (
              <input
                  type="month"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:border-brand-500"
              />

          )}
          </div>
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

      {/* 4. Tabel Data Lead */}
      <LeadTable
          leads={leads}
          loading={loading}
          pagination={pagination}
          onPageChange={(page, perPage) =>
              setPagination((prev) => ({
                  ...prev,
                  page,
                  ...(perPage ? { perPage } : {}),
              }))
          }
          onView={handleView}
          onConvert={handleConvert}
          onDelete={handleDelete}
          formatDate={formatDate}
      />

      {/* Modal Detail Lead */}
      <LeadDetailModal 
        open={openModal} 
        onClose={() => setOpenModal(false)} 
        data={selected} 
        onSuccess={loadData} 
      />
    </div>
  );
}