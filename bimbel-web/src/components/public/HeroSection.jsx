import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { assetUrl } from "@/config/env";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination, Autoplay } from "swiper/modules";
import {
  ArrowRight,
  Award,
  Building2,
  ClipboardCheck,
  GraduationCap,
  Home,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import "swiper/css";
import "swiper/css/pagination";
import { getBanners } from "@/services/public/websiteService";

export default function HeroBannerSection() {
  const [banners, setBanners] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const res = await getBanners();
        setBanners(res.data?.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    loadData();
  }, []);

  const stats = [
    { icon: GraduationCap, value: "SD – SMA", label: "Semua Jenjang" },
    { icon: Home, value: "Home Visit", label: "& Kelas Gedung" },
    { icon: ClipboardCheck, value: "Try Out", label: "Evaluasi Berkala" },
    { icon: ShieldCheck, value: "Realtime", label: "Monitoring Ortu" },
  ];

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-slate-950 text-white pt-14 pb-24 lg:pt-20 lg:pb-28"
    >
      {/* Decorative Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.28),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(99,102,241,0.22),transparent_45%)] pointer-events-none" />
      <div className="absolute inset-0 opacity-20 bg-[linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] bg-[size:48px_48px] pointer-events-none" />

      <div className="relative z-10 container mx-auto px-6">
        <div
          className={`grid gap-12 items-center ${
            banners.length > 0 ? "lg:grid-cols-12" : "max-w-4xl mx-auto text-center"
          }`}
        >
          {/* MAIN COPY */}
          <div
            className={
              banners.length > 0
                ? "lg:col-span-6 flex flex-col items-start"
                : "flex flex-col items-center"
            }
          >
            <span className="inline-flex items-center gap-2 bg-blue-500/15 border border-blue-400/30 text-blue-300 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold tracking-wide mb-6">
              <Sparkles size={15} className="text-blue-400" />
              Bimbel Terpercaya di Kraksaan &amp; Probolinggo
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.1] mb-6">
              Raih Prestasi Terbaik Bersama{" "}
              <span className="bg-gradient-to-r from-blue-400 via-sky-300 to-indigo-300 bg-clip-text text-transparent">
                Bimbel Reng Kraksaan
              </span>
            </h1>

            <p
              className={`text-base sm:text-lg text-slate-300 leading-relaxed mb-8 ${
                banners.length > 0 ? "max-w-xl" : "max-w-2xl"
              }`}
            >
              Pendampingan belajar terstruktur bersama tentor berpengalaman,
              pilihan kelas gedung maupun home visit, ujian online, serta
              laporan perkembangan siswa langsung untuk orang tua.
            </p>

            <div className="flex flex-wrap justify-center gap-4 mb-10">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-7 py-3.5 rounded-xl font-bold shadow-lg shadow-blue-600/30 transition-all hover:-translate-y-0.5"
              >
                Daftar Sekarang
                <ArrowRight size={18} />
              </Link>

              <a
                href="#packages"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/20 text-white px-7 py-3.5 rounded-xl font-semibold backdrop-blur-xs transition-colors"
              >
                <Building2 size={18} className="text-blue-300" />
                Lihat Paket Belajar
              </a>
            </div>

            {/* Trust Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
              {stats.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.value}
                    className="bg-white/5 border border-white/10 rounded-2xl p-3.5 text-left backdrop-blur-xs"
                  >
                    <Icon size={18} className="text-blue-400 mb-2" />
                    <div className="text-sm font-extrabold text-white">
                      {item.value}
                    </div>
                    <div className="text-xs text-slate-400">{item.label}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT BANNER CAROUSEL (ONLY WHEN ACTIVE BANNERS EXIST) */}
          {banners.length > 0 && (
            <div className="lg:col-span-6">
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-white/15 bg-slate-900">
                <Swiper
                  modules={[Pagination, Autoplay]}
                  autoplay={{ delay: 5000, disableOnInteraction: false }}
                  pagination={{ clickable: true }}
                  loop={banners.length > 1}
                  className="w-full"
                >
                  {banners.map((banner) => (
                    <SwiperSlide key={banner.id}>
                      <div className="relative h-[320px] sm:h-[400px] lg:h-[450px]">
                        <img
                          src={assetUrl(banner.image_url)}
                          alt={banner.title || "Banner Bimbel Reng Kraksaan"}
                          className="w-full h-full object-cover"
                        />
                        {(banner.title || banner.subtitle) && (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-6 pt-16 text-white">
                            {banner.title && (
                              <p className="font-bold text-lg sm:text-xl line-clamp-1">
                                {banner.title}
                              </p>
                            )}
                            {banner.subtitle && (
                              <p className="text-xs sm:text-sm text-slate-200 mt-1 line-clamp-2">
                                {banner.subtitle}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </SwiperSlide>
                  ))}
                </Swiper>
                <div className="absolute top-4 left-4 z-10 inline-flex items-center gap-1.5 bg-slate-950/70 backdrop-blur-xs border border-white/15 px-3 py-1.5 rounded-full text-xs font-semibold text-white">
                  <Award size={14} className="text-amber-400" />
                  Program Unggulan
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
