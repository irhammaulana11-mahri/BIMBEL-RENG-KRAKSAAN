import PageMeta from "@/components/layout/PageMeta";
import { useEffect, useState } from "react";
import { assetUrl } from "@/config/env";
import { Link } from "react-router-dom";
import { CalendarDays, Eye, ArrowRight } from "lucide-react";
import { getArticles } from "@/services/public/websiteService";
import { formatDateId } from "@/utils/format";
import ListStatus from "@/components/public/ListStatus";

export default function ArticleListPage() {
  // null = masih memuat
  const [articles, setArticles] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getArticles()
      .then((res) => setArticles(res.data?.data || []))
      .catch(() => setFailed(true));
  }, []);

  return (
    <section className="py-16 sm:py-20 bg-slate-50 min-h-[70vh]">
      <PageMeta title="Artikel" description="Tips belajar, strategi ujian, dan informasi pendidikan untuk siswa dan orang tua." />
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-block text-brand-600 font-bold text-xs uppercase tracking-widest mb-2">
            Blog &amp; Edukasi
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900">
            Semua Artikel
          </h1>
          <p className="text-slate-500 mt-3 text-base">
            Tips belajar, strategi ujian, dan informasi pendidikan terbaru untuk siswa dan orang tua.
          </p>
        </div>

        <ListStatus items={articles} failed={failed} label="artikel" />

        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-7">
          {articles?.map((item) => {
            const pubDate = formatDateId(item.publish_date);
            return (
              <Link
                key={item.id}
                to={`/articles/${item.slug}`}
                className="group flex flex-col h-full bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-xs hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
              >
                <div className="overflow-hidden bg-slate-100 h-56">
                  <img
                    src={assetUrl(item.featured_image)}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                </div>

                <div className="p-6 flex flex-col flex-1">
                  {item.categories?.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {item.categories.slice(0, 2).map((cat) => (
                        <span
                          key={cat.id}
                          className="bg-brand-50 text-brand-600 border border-brand-100 px-3 py-1 rounded-full text-xs font-semibold"
                        >
                          {cat.category_name}
                        </span>
                      ))}
                    </div>
                  )}

                  <h3 className="font-extrabold text-lg text-slate-900 line-clamp-2 group-hover:text-brand-600 transition-colors">
                    {item.title}
                  </h3>

                  <p className="text-sm text-slate-600 mt-2.5 line-clamp-3 flex-1 leading-relaxed">
                    {item.summary}
                  </p>

                  <div className="flex items-center justify-between pt-4 mt-5 border-t border-slate-100 text-xs font-medium text-slate-500">
                    {pubDate ? (
                      <span className="flex items-center gap-1.5">
                        <CalendarDays size={15} className="text-slate-400" />
                        {pubDate}
                      </span>
                    ) : (
                      <span className="text-slate-400">Artikel Edukasi</span>
                    )}
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1.5">
                        <Eye size={15} className="text-slate-400" />
                        {item.view_count || 0}
                      </span>
                      <ArrowRight size={15} className="text-brand-600 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}