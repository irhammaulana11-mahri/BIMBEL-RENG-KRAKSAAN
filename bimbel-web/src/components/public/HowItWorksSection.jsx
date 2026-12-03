import { Link } from "react-router-dom";
import { ArrowRight, ClipboardEdit, MessageSquareCheck, Rocket } from "lucide-react";

export default function HowItWorksSection() {
  const steps = [
    {
      step: "01",
      icon: ClipboardEdit,
      title: "Pilih Paket & Daftar",
      description:
        "Isi formulir pendaftaran singkat secara online dan pilih jenjang serta program belajar yang sesuai.",
    },
    {
      step: "02",
      icon: MessageSquareCheck,
      title: "Konsultasi & Jadwal",
      description:
        "Admin kami akan menghubungi via WhatsApp untuk pemetaan kebutuhan siswa dan penentuan jadwal.",
    },
    {
      step: "03",
      icon: Rocket,
      title: "Mulai Belajar & Pantau",
      description:
        "Siswa mulai belajar bersama tentor, sementara orang tua memantau absensi dan rapor lewat portal.",
    },
  ];

  return (
    <section className="py-20 bg-white">
      <div className="container mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-block text-blue-600 font-bold text-xs uppercase tracking-widest mb-2">
            Cara Bergabung
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mb-3">
            3 Langkah Mudah Mulai Belajar
          </h2>
          <p className="text-slate-500 text-base sm:text-lg">
            Proses pendaftaran cepat dan didampingi langsung oleh tim kami
          </p>
        </div>

        <div className="relative grid md:grid-cols-3 gap-6 lg:gap-8">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative bg-slate-50/70 hover:bg-white rounded-3xl border border-slate-100 p-7 sm:p-8 shadow-xs hover:shadow-xl transition-all duration-300"
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20">
                    <Icon size={22} />
                  </div>
                  <span className="text-3xl font-black text-slate-200 select-none">
                    {item.step}
                  </span>
                </div>

                <h3 className="text-xl font-extrabold text-slate-900 mb-2.5">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="text-center mt-10">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 text-sm font-bold text-blue-600 hover:text-blue-700 hover:underline"
          >
            Mulai Pendaftaran Sekarang
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
