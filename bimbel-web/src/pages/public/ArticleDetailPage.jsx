import { useEffect, useState } from "react";
import { assetUrl } from "@/config/env";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { getArticleBySlug } from "@/services/public/websiteService";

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

  return (
    <section className="py-20">

      <div className="max-w-4xl mx-auto px-6">

        <img
          src={assetUrl(article.featured_image)}
          className="
          w-full
          h-[500px]
          object-cover
          rounded-3xl
          "
        />

        <div className="mt-10">

          <div className="
          flex
          gap-3
          mb-4
          flex-wrap
          ">
            {article.categories?.map((cat) => (
              <span
                key={cat.id}
                className="
                px-3
                py-1
                bg-blue-100
                text-blue-600
                rounded-full
                text-sm
                "
              >
                {cat.category_name}
              </span>
            ))}
          </div>

          <h1 className="
          text-5xl
          font-bold
          leading-tight
          ">
            {article.title}
          </h1>

          <div className="
          flex
          gap-6
          mt-4
          text-gray-500
          ">
            <span>
              👤 {article.author?.name}
            </span>

            <span>
              👁 {article.view_count}
            </span>
          </div>

          <div className="
          prose
          max-w-none
          mt-10
          ">
            {/* Isi artikel ditulis sebagai teks biasa: ditampilkan sebagai teks (bukan HTML) agar
                skrip yang disisipkan tidak pernah dijalankan di browser pengunjung (SEC-05) */}
            {(article.content || "").split(/\n\s*\n/).map((paragraph, i) => (
              <p key={i} className="whitespace-pre-line">{paragraph}</p>
            ))}
          </div>

        </div>

      </div>

    </section>
  );
}