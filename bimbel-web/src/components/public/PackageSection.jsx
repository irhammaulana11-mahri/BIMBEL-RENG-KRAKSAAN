import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle,
  Clock,
  CalendarDays,
  Home,
  Building2,
  Star,
  Video
} from "lucide-react";

import { getPackages } from "@/services/public/websiteService";

export default function PackageSection() {
  const [packages, setPackages] = useState([]);
  const [activeType, setActiveType] = useState("ALL");

  useEffect(() => {
    const loadData = async () => {
      try {
        const res = await getPackages();
        setPackages(res.data.data || []);
      } catch (err) {
        console.log(err);
      }
    };
    loadData();
  }, []);

  const getColor = (color) => {
    switch (color) {
      case "green":
        return {
          border: "border-emerald-500",
          ring: "ring-emerald-400",
          text: "text-emerald-600",
          button: "bg-emerald-600 hover:bg-emerald-700",
        };

      case "red":
        return {
          border: "border-rose-500",
          ring: "ring-rose-400",
          text: "text-rose-600",
          button: "bg-rose-600 hover:bg-rose-700",
        };

      default:
        return {
          border: "border-blue-500",
          ring: "ring-blue-500",
          text: "text-blue-600",
          button: "bg-blue-600 hover:bg-blue-700",
        };
    }
  };

  const filterTabs = [
    { key: "ALL", label: "Semua Paket" },
    { key: "REGULER", label: "Kelas Gedung" },
    { key: "PRIVATE", label: "Home Visit" },
    { key: "ONLINE", label: "Kelas Online" },
  ];

  const availableTypes = new Set(packages.map((p) => p.class_type));
  const visibleTabs = filterTabs.filter(
    (t) => t.key === "ALL" || availableTypes.has(t.key)
  );
  const filteredPackages =
    activeType === "ALL"
      ? packages
      : packages.filter((p) => p.class_type === activeType);

  return (
    <section id="packages" className="py-20 lg:py-24 bg-slate-50">
      <div className="container mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="inline-block text-blue-600 font-bold text-xs uppercase tracking-widest mb-2">
            Program Belajar
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 mb-3">
            Paket Bimbel
          </h2>
          <p className="text-slate-500 text-base sm:text-lg">
            Pilih paket terbaik sesuai jenjang dan kebutuhan belajar siswa
          </p>
        </div>

        {visibleTabs.length > 2 && (
          <div className="flex flex-wrap justify-center gap-2 mb-12">
            {visibleTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveType(tab.key)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                  activeType === tab.key
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white text-slate-600 border border-slate-200 hover:border-blue-300 hover:text-blue-600"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
          {filteredPackages.map((item, index) => {
            // Warna kartu mengikuti tipe kelas paket
            const style = getColor({ PRIVATE: "green", ONLINE: "red" }[item.class_type]);
            const isPopular = activeType === "ALL" && index === 1;
            return (
              <div
                key={item.id}
                className={`relative flex flex-col bg-white rounded-3xl shadow-lg border-t-4 ${style.border}
                  p-7 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl
                  ${isPopular ? `lg:scale-[1.03] ring-2 ${style.ring}` : "border border-slate-100"}
                `}
              >
                {isPopular && (
                  <div className="absolute top-5 right-5">
                    <span className="bg-amber-500 text-white px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 shadow-xs">
                      <Star size={13} />
                      TERLARIS
                    </span>
                  </div>
                )}

                <h3 className="text-xl font-extrabold text-slate-900 mb-1 pr-20">
                  {item.package_name}
                </h3>
                <p className="text-sm font-medium text-slate-500 mb-5">
                  {item.education_level}
                </p>
                <div className="mb-6 pb-5 border-b border-slate-100">
                  <span className={`text-3xl font-extrabold ${style.text}`}>
                    Rp {Number(item.default_price || 0).toLocaleString("id-ID")}
                  </span>
                  <span className="text-sm text-slate-500 ml-1">/ bulan</span>
                </div>

                <div className="space-y-3.5 mb-7 flex-1 text-sm text-slate-700">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle size={17} className="text-emerald-500 shrink-0" />
                    <span>Tutor Berpengalaman</span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <CalendarDays size={17} className="text-emerald-500 shrink-0" />
                    <span>{item.meeting_per_month}x Pertemuan / Bulan</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Clock size={17} className="text-emerald-500 shrink-0" />
                    <span>{item.duration_minutes} Menit / Pertemuan</span>
                  </div>

                  {item.class_type === "PRIVATE" && (
                    <div className="flex items-center gap-2.5">
                      <Home size={17} className="text-emerald-500 shrink-0" />
                      <span>Home Visit</span>
                    </div>
                  )}

                  {item.class_type === "REGULER" && (
                    <div className="flex items-center gap-2.5">
                      <Building2 size={17} className="text-emerald-500 shrink-0" />
                      <span>Kelas Gedung</span>
                    </div>
                  )}

                  {item.class_type === "ONLINE" && (
                    <div className="flex items-center gap-2.5">
                      <Video size={17} className="text-emerald-500 shrink-0" />
                      <span>Kelas Online</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2.5">
                    <CheckCircle size={17} className="text-emerald-500 shrink-0" />
                    <span>Monitoring Orang Tua</span>
                  </div>
                </div>

                <Link
                  to={`/register?package=${item.id}`}
                  className={`mt-auto inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl text-white text-sm font-semibold transition-colors ${style.button}`}
                >
                  Pilih Paket
                  <ArrowRight size={16} />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}