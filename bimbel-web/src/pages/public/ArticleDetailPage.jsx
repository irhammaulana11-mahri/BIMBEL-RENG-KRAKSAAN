import PageMeta from "@/components/layout/PageMeta";
import { useEffect, useState } from "react";
import { assetUrl } from "@/config/env";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, AlertCircle, CalendarDays, Eye, User } from "lucide-react";
import { getArticleBySlug } from "@/services/public/websiteService";
import { formatDateId } from "@/utils/format";

export default function ArticleDetailPage() {
  const { slug } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const res = await getArticleBySlug(slug);
        if (active) {
          setArticle(res.data?.data || null);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.status === 404
              ? "Artikel tidak ditemukan."
              : "Gagal memuat artikel. Silakan coba lagi."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 space-y-6 animate-pulse">
        <div className="h-[360px] rounded-3xl bg-slate-100" />
        <div className="h-10 w-3/4 rounded-xl bg-slate-100" />
        <div className="h-32 rounded-xl bg-slate-100" />
      </div>
    );
  }

  if (error || !article) {
    return (
      <section className="py-20 px-6">
        <PageMeta title="Artikel tidak ditemukan" noindex />
        <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-100 shadow-lg p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle size={28} />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {error || "Artikel tidak ditemukan."}
          </h1>
          <Link
            to="/articles"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          >
            <ArrowLeft size={16} />
            Kembali ke Daftar Artikel
          </Link>
        </div>
      </section>
    );
  }

  const pubDate = formatDateId(article.publish_date);
  const paragraphs = (article.content || "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <section className="py-12 sm:py-16 bg-slate-50/70">
      <PageMeta title={article.title} description={(article.summary || article.content || "").slice(0, 155)} />
      <div className="max-w-4xl mx-auto px-6">
        <Link
          to="/articles"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand-600 transition-colors mb-6"
        >
          <ArrowLeft size={16} />
          Kembali ke Semua Artikel
        </Link>

        {article.featured_image && (
          <img
            src={assetUrl(article.featured_image)}
            alt={article.title}
            className="w-full h-[260px] sm:h-[420px] object-cover rounded-3xl shadow-sm bg-slate-100"
          />
        )}

        <article className="mt-8 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-10">
          {article.categories?.length > 0 && (
            <div className="flex gap-2 mb-4 flex-wrap">
              {article.categories.map((cat) => (
                <span
                  key={cat.id}
                  className="px-3 py-1 bg-brand-50 text-brand-700 border border-brand-100 rounded-full text-xs font-semibold"
                >
                  {cat.category_name}
                </span>
              ))}
            </div>
          )}

          <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 leading-tight tracking-tight">
            {article.title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 pb-6 border-b border-slate-100 text-sm font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <User size={15} className="text-slate-400" />
              {article.author?.name || "Tim Bimbel Reng Kraksaan"}
            </span>
            {pubDate && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={15} className="text-slate-400" />
                {pubDate}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Eye size={15} className="text-slate-400" />
              {article.view_count || 0} kali dibaca
            </span>
          </div>

          {article.summary && (
            <p className="mt-6 text-base sm:text-lg font-medium text-slate-600 leading-relaxed bg-slate-50 border-l-4 border-brand-500 px-4 py-3 rounded-r-xl">
              {article.summary}
            </p>
          )}

          <div className="mt-8 space-y-5 text-base sm:text-[17px] text-slate-700 leading-8">
            {/* Isi artikel ditulis sebagai teks biasa: ditampilkan sebagai teks (bukan HTML) agar
                skrip yang disisipkan tidak pernah dijalankan di browser pengunjung (SEC-05) */}
            {paragraphs.map((paragraph, i) => (
              <p key={i} className="whitespace-pre-line">{paragraph}</p>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}