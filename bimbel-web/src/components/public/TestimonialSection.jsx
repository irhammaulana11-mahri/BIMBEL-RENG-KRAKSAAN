import { useEffect, useState } from "react";
import { assetUrl } from "@/config/env";
import { getTestimonials } from "@/services/public/websiteService";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination, Autoplay } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import { Quote, Star } from "lucide-react";

function StudentAvatar({ photoUrl, name }) {
  const [imgError, setImgError] = useState(false);
  const initials = (name || "S")
    .split(" ")
    .map((w) => w.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (!photoUrl || imgError) {
    return (
      <div className="w-14 h-14 rounded-full bg-blue-50 border-2 border-blue-100 text-blue-600 flex items-center justify-center font-extrabold text-base shrink-0">
        {initials}
      </div>
    );
  }

  return (
    <img
      src={assetUrl(photoUrl)}
      alt={name}
      onError={() => setImgError(true)}
      className="w-14 h-14 rounded-full object-cover border-2 border-blue-100 shrink-0"
    />
  );
}

export default function TestimonialSection() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const res = await getTestimonials();
        setItems(res.data?.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    loadData();
  }, []);

  if (items.length === 0) {
    return null;
  }

  const renderStars = (rating = 5) => {
    return [...Array(rating)].map((_, index) => (
      <Star
        key={index}
        size={16}
        className="fill-amber-400 text-amber-400"
      />
    ));
  };

  return (
    <section id="testimonials" className="py-20 lg:py-24 bg-white">
      <div className="container mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-block text-blue-600 font-bold text-xs uppercase tracking-widest mb-2">
            Testimoni Siswa
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 mb-3">
            Apa Kata Mereka?
          </h2>
          <p className="text-slate-500 text-base sm:text-lg">
            Pengalaman siswa yang telah belajar bersama Bimbel Reng Kraksaan.
          </p>
        </div>

        <Swiper
          modules={[Pagination, Autoplay]}
          pagination={{ clickable: true }}
          autoplay={{ delay: 5000, disableOnInteraction: false }}
          spaceBetween={24}
          breakpoints={{
            0: { slidesPerView: 1 },
            768: { slidesPerView: 2 },
            1200: { slidesPerView: 3 },
          }}
          className="pb-12"
        >
          {items.map((item) => (
            <SwiperSlide key={item.id} className="!h-auto">
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300 p-7 sm:p-8 h-full flex flex-col">
                <Quote size={34} className="text-blue-500/80 mb-4" />
                <div className="flex gap-1 mb-4">{renderStars(item.rating)}</div>
                <p className="text-slate-600 text-sm sm:text-base italic leading-relaxed flex-1">
                  &ldquo;{item.testimonial}&rdquo;
                </p>
                <div className="flex items-center gap-3.5 mt-7 pt-5 border-t border-slate-100">
                  <StudentAvatar
                    photoUrl={item.photo_url}
                    name={item.student_name}
                  />
                  <div>
                    <h4 className="font-bold text-base text-slate-900">
                      {item.student_name}
                    </h4>
                    <p className="text-slate-500 text-xs sm:text-sm">
                      {item.school_name}
                    </p>
                  </div>
                </div>
              </div>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
    </section>
  );
}
