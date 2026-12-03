import { useEffect, useState } from "react";
import { assetUrl } from "@/config/env";
import { CalendarDays, Eye, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { getArticles } from "@/services/public/websiteService";
import { formatDateId } from "@/utils/format";

export default function ArticleSection() {
  const [articles, setArticles] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const res = await getArticles();
        setArticles(res.data?.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    loadData();
  }, []);

  if (articles.length === 0) {
    return null;
  }

  return (
    <section id="articles" className="py-20 lg:py-24 bg-slate-50">
      <div className="container mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-block text-blue-600 font-bold text-xs uppercase tracking-widest mb-2">
            Blog &amp; Edukasi
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 mb-3">
            Artikel Terbaru
          </h2>
          <p className="text-slate-500 text-base sm:text-lg">
            Tips belajar, informasi pendidikan, dan berbagai artikel bermanfaat
            untuk siswa dan orang tua.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-7">
          {articles.slice(0, 3).map((item) => (
            <Link
              key={item.id}
              to={`/articles/${item.slug}`}
              className="group flex flex-col h-full bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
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
                        className="bg-blue-50 text-blue-600 border border-blue-100 px-3 py-1 rounded-full text-xs font-semibold"
                      >
                        {cat.category_name}
                      </span>
                    ))}
                  </div>
                )}
                <h3 className="text-lg font-extrabold text-slate-900 mb-2.5 line-clamp-2 group-hover:text-blue-600 transition-colors">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 line-clamp-3 mb-5 flex-1 leading-relaxed">
                  {item.summary}
                </p>
                <div className="flex items-center justify-between text-xs font-medium text-slate-500 border-t border-slate-100 pt-4 mt-auto">
                  {formatDateId(item.publish_date) ? (
                    <div className="flex items-center gap-1.5">
                      <CalendarDays size={15} className="text-slate-400" />
                      <span>{formatDateId(item.publish_date)}</span>
                    </div>
                  ) : (
                    <span className="text-slate-400">Artikel Edukasi</span>
                  )}
                  <div className="flex items-center gap-1.5">
                    <Eye size={15} className="text-slate-400" />
                    <span>{item.view_count || 0}</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="text-center mt-12">
          <Link
            to="/articles"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-7 py-3.5 rounded-xl font-semibold shadow-sm transition-colors"
          >
            Baca Semua Artikel
            <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </section>
  );
}
