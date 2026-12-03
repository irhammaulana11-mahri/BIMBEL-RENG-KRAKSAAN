import { useEffect, useState } from "react";
import Toast from "../../../components/ui/Toast";
import { useToast } from "../../../hooks/useToast";
import { useConfirm } from "@/components/ui/confirmation";
import { getApiErrorMessage } from "@/utils/apiError";
import { Plus, Layers, CheckCircle, XCircle } from "lucide-react";
import { getArticles, deleteArticle } from "@/services/admin/website/articleService";
import ArticleTable from "../../../components/admin/website/article/ArticleTable";
import ArticleModal from "../../../components/admin/website/article/ArticleModal";
import PremiumStatCard from "../../../components/ui/StatCard";
import PageHeader from "../../../components/ui/PageHeader";
import Button from "../../../components/ui/Button";
import RefreshButton from "../../../components/ui/RefreshButton";


export default function ArticlePage() {
  const confirm = useConfirm();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [selected, setSelected] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await getArticles();
      setArticles(res.data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = () => {
    setSelected(null);
    setOpenModal(true);
  };

  const handleEdit = (item) => {
    setSelected(item);
    setOpenModal(true);
  };

  const handleDelete = async (id) => {
    const ok = await confirm.delete({ title: "Hapus Artikel?", message: "Artikel ini akan dihapus dari publikasi website." });
    if (!ok) return;
    try {
      await deleteArticle(id);
      showSuccess("Artikel dihapus.");
      loadData();
    } catch (error) {
      showError(getApiErrorMessage(error, "Gagal menghapus data."));
    }
  };

  const publishedCount = articles.filter((item) => item.is_published).length;

  return (
    <div className="page-card space-y-6 animate-in fade-in duration-300">
      <Toast show={toast.show} message={toast.message} type={toast.type} onClose={hideToast} />

      <PageHeader
        title="Manajemen Artikel"
        description="Kelola publikasi materi edukasi, info seputar UTBK/SNBT, dan rilis berita resmi bimbel."
        actions={
          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <RefreshButton onClick={loadData} loading={loading} />
            <Button onClick={handleCreate}>
              <Plus className="w-4 h-4" /> Tambah Artikel
            </Button>
          </div>
        }
      />

      {/* Row Kumpulan Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <PremiumStatCard title="Total Artikel" value={articles.length} desc="Tercatat di server" icon={Layers} colorClass="bg-slate-50 text-slate-600" />
        <PremiumStatCard title="Published" value={publishedCount} desc="Tayang & dapat dibaca" icon={CheckCircle} colorClass="bg-green-50 text-green-700" />
        <PremiumStatCard title="Draft" value={articles.length - publishedCount} desc="Dalam tahap penulisan" icon={XCircle} colorClass="bg-red-50 text-red-700" />
      </div>

      {/* Wadah Utama Tunggal Pembungkus Konten Tabel */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        
        {/* Render Komponen Tabel Baru */}
        <ArticleTable 
          data={articles} 
          loading={loading} 
          onEdit={handleEdit} 
          onDelete={handleDelete} 
        />

      </div>

      <ArticleModal open={openModal} onClose={() => setOpenModal(false)} data={selected} onSuccess={loadData}/>
    </div>
  );
}