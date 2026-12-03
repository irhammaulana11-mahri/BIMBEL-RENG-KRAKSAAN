import { useEffect, useState } from "react";
import { assetUrl } from "@/config/env";
import { CalendarDays, ArrowRight } from "lucide-react";
import { getActivities } from "@/services/public/websiteService";
import { formatDateId } from "@/utils/format";
import { Link } from "react-router-dom";

export default function ActivitySection() {
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const res = await getActivities();
        setActivities(res.data?.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    loadData();
  }, []);

  if (activities.length === 0) {
    return null;
  }

  return (
    <section id="activities" className="py-20 lg:py-24 bg-white">
      <div className="container mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-block text-blue-600 font-bold text-xs uppercase tracking-widest mb-2">
            Kegiatan Bimbel
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 mb-3">
            Kegiatan Terbaru
          </h2>
          <p className="text-slate-500 text-base sm:text-lg">
            Dokumentasi kegiatan belajar, try out, seminar, dan berbagai
            aktivitas siswa Bimbel Reng Kraksaan.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-7">
          {activities.slice(0, 3).map((item) => (
            <Link
              key={item.id}
              to={`/activities/${item.id}`}
              className="group flex flex-col h-full bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
            >
              <div className="relative overflow-hidden bg-slate-100 h-60">
                <img
                  src={assetUrl(item.cover_image)}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/50 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 bg-white/95 backdrop-blur-xs text-slate-800 px-3 py-1 rounded-full text-xs font-semibold shadow-xs">
                  <CalendarDays size={14} className="text-blue-600" />
                  {formatDateId(item.activity_date) || "Kegiatan Bimbel"}
                </span>
              </div>

              <div className="p-6 flex flex-col flex-1">
                <h3 className="text-lg font-extrabold text-slate-900 mb-2.5 line-clamp-2 group-hover:text-blue-600 transition-colors">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </Link>
          ))}
        </div>

        <div className="text-center mt-12">
          <Link
            to="/activities"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-7 py-3.5 rounded-xl font-semibold shadow-sm transition-colors"
          >
            Lihat Semua Kegiatan
            <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </section>
  );
}
