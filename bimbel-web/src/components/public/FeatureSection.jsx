import {
  GraduationCap,
  BookOpen,
  Users,
  ShieldCheck,
} from "lucide-react";

export default function FeatureSection() {
  const features = [
    {
      title: "Tutor Berpengalaman",
      description:
        "Pengajar profesional dan berpengalaman membimbing siswa mencapai prestasi terbaik.",
      icon: GraduationCap,
      badge: "bg-blue-50 text-blue-600 border-blue-100",
    },
    {
      title: "Metode Efektif",
      description:
        "Metode belajar modern yang mudah dipahami dan sesuai kebutuhan siswa.",
      icon: BookOpen,
      badge: "bg-emerald-50 text-emerald-600 border-emerald-100",
    },
    {
      title: "Kelas Fleksibel",
      description:
        "Pilihan Home Visit, kelas gedung, maupun online dengan jadwal fleksibel.",
      icon: Users,
      badge: "bg-amber-50 text-amber-600 border-amber-100",
    },
    {
      title: "Monitoring Orang Tua",
      description:
        "Perkembangan belajar dan kehadiran siswa dipantau secara berkala lewat portal.",
      icon: ShieldCheck,
      badge: "bg-indigo-50 text-indigo-600 border-indigo-100",
    },
  ];

  return (
    <section className="relative z-20 -mt-12 mb-16">
      <div className="container mx-auto px-6">
        <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-100 p-6 sm:p-8 lg:p-10">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {features.map((item, index) => {
              const Icon = item.icon;

              return (
                <div
                  key={index}
                  className="flex items-start gap-4 p-3 rounded-2xl hover:bg-slate-50/90 transition-colors"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center flex-shrink-0 ${item.badge}`}
                  >
                    <Icon size={24} />
                  </div>

                  <div>
                    <h3 className="font-bold text-base sm:text-lg text-slate-900 mb-1.5">
                      {item.title}
                    </h3>

                    <p className="text-sm text-slate-500 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
