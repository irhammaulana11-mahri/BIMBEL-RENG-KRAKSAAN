import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Trophy,
} from "lucide-react";
import heroStudentsImg from "@/assets/hero-students.jpg";

export default function HeroSection() {
  const highlights = [
    "Tentor Berpengalaman",
    "Materi Terstruktur",
    "Lingkungan Belajar Nyaman",
  ];

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-gradient-to-b from-sky-50 via-blue-50/45 to-white text-slate-900 pt-10 pb-20 lg:pt-14 lg:pb-24"
    >
      {/* Decorative soft sky glow */}
      <div className="absolute -top-24 right-0 w-[460px] h-[460px] rounded-full bg-sky-200/35 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[340px] h-[340px] rounded-full bg-brand-100/40 blur-3xl pointer-events-none" />

      <div className="relative z-10 container mx-auto px-6">
        <div className="grid gap-10 lg:gap-8 items-center lg:grid-cols-12">
          {/* MAIN COPY */}
          <div className="lg:col-span-6 flex flex-col items-start">
            <span className="inline-flex items-center gap-2 bg-white border border-sky-200/80 text-brand-700 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold shadow-2xs mb-5">
              <GraduationCap size={16} className="text-brand-600" />
              Bimbingan Belajar Terpercaya di Kraksaan
            </span>

            <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-black tracking-tight leading-[1.14] text-slate-950 mb-4">
              Bimbel Reng Kraksaan
              <span className="block mt-1">
                Bimbingan Belajar untuk{" "}
                <span className="text-brand-600">Prestasi</span> yang Lebih Baik
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed mb-7 max-w-xl">
              Pendampingan belajar yang terarah, menyenangkan, dan sesuai
              kebutuhan siswa. Siap membantu meraih prestasi akademik dan
              cita-cita.
            </p>

            <div className="flex flex-wrap gap-3.5 mb-7">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white px-7 py-3.5 rounded-xl font-bold shadow-lg shadow-brand-500/25 transition-all hover:-translate-y-0.5"
              >
                Daftar Sekarang
                <ArrowRight size={18} />
              </Link>

              <a
                href="#packages"
                className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 px-6 py-3.5 rounded-xl font-semibold shadow-2xs transition-colors"
              >
                <BookOpen size={18} className="text-brand-500" />
                Lihat Paket Belajar
              </a>
            </div>

            {/* Inline Checkmarks */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm font-semibold text-slate-700">
              {highlights.map((label) => (
                <span key={label} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* RIGHT BLENDED VISUAL (NO BANNER CARD) */}
          <div className="lg:col-span-6 relative flex items-center justify-center">
            <div className="relative w-full max-w-lg">
              <img
                src={heroStudentsImg}
                alt="Siswa Berprestasi Bimbel Reng Kraksaan"
                className="w-full h-[300px] sm:h-[370px] lg:h-[400px] object-cover object-top [mask-image:radial-gradient(ellipse_at_center,black_62%,transparent_98%)]"
              />

              {/* Floating Achievement Badge */}
              <div className="hidden sm:flex items-center gap-3 absolute bottom-6 right-2 lg:right-0 bg-white/95 backdrop-blur-xs border border-slate-200/80 rounded-2xl shadow-lg px-4 py-3">
                <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
                  <Trophy size={19} />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-slate-900 leading-tight">
                    Raih Prestasi
                  </p>
                  <p className="text-xs font-medium text-slate-500">
                    Bersama Kami
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
