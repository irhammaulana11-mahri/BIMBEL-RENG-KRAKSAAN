import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { assetUrl } from "@/config/env";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";
import { ArrowRight } from "lucide-react";
import "swiper/css";
import "swiper/css/pagination";
import { getBanners } from "@/services/public/websiteService";

export default function BannerSection() {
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

  if (banners.length === 0) {
    return null;
  }

  return (
    <section className="py-12 bg-white">
      <div className="container mx-auto px-6">
        <div className="relative rounded-3xl overflow-hidden shadow-xl border border-slate-100">
          <Swiper
            modules={[Autoplay, Pagination]}
            autoplay={{ delay: 4500, disableOnInteraction: false }}
            pagination={{ clickable: true }}
            loop={banners.length > 1}
          >
            {banners.map((item) => {
              const isExternal =
                item.button_link && /^https?:\/\//i.test(item.button_link);

              return (
                <SwiperSlide key={item.id}>
                  <div className="relative h-[320px] sm:h-[400px] lg:h-[440px]">
                    <img
                      src={assetUrl(item.image_url)}
                      alt={item.title || "Banner Promo"}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-900/55 to-slate-900/15" />

                    <div className="absolute inset-0 flex items-center">
                      <div className="px-7 sm:px-12 lg:px-16 max-w-2xl text-white">
                        {item.title && (
                          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold leading-tight">
                            {item.title}
                          </h2>
                        )}
                        {item.subtitle && (
                          <p className="mt-3 sm:mt-4 text-sm sm:text-lg text-slate-200 leading-relaxed line-clamp-3">
                            {item.subtitle}
                          </p>
                        )}
                        {item.button_text && item.button_link && (
                          isExternal ? (
                            <a
                              href={item.button_link}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 mt-6 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl text-sm sm:text-base font-semibold shadow-md transition-colors"
                            >
                              {item.button_text}
                              <ArrowRight size={18} />
                            </a>
                          ) : (
                            <Link
                              to={item.button_link}
                              className="inline-flex items-center gap-2 mt-6 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl text-sm sm:text-base font-semibold shadow-md transition-colors"
                            >
                              {item.button_text}
                              <ArrowRight size={18} />
                            </Link>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </SwiperSlide>
              );
            })}
          </Swiper>
        </div>
      </div>
    </section>
  );
}
