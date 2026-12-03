import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Phone } from "lucide-react";
import { getCompanyProfile } from "@/services/public/websiteService";

function formatWhatsappNumber(rawPhone) {
  if (!rawPhone) return null;
  const digits = String(rawPhone).replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits.startsWith("62") ? digits : `62${digits}`;
}

export default function CTASection() {
  const [waNumber, setWaNumber] = useState(null);

  useEffect(() => {
    const loadCompany = async () => {
      try {
        const res = await getCompanyProfile();
        const whatsapp = res.data?.data?.whatsapp;
        setWaNumber(formatWhatsappNumber(whatsapp));
      } catch (err) {
        console.error(err);
      }
    };
    loadCompany();
  }, []);

  return (
    <section className="py-20 lg:py-24 bg-white">
      <div className="container mx-auto px-6">
        <div className="relative overflow-hidden rounded-3xl lg:rounded-[40px] bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 p-8 sm:p-12 lg:p-20 text-white shadow-2xl">
          <div className="relative z-10 max-w-3xl">
            <span className="inline-block bg-white/20 backdrop-blur-xs px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold tracking-wider">
              PENDAFTARAN DIBUKA
            </span>

            <h2 className="text-3xl sm:text-4xl lg:text-6xl font-extrabold mt-6 leading-tight">
              Siap Bergabung Bersama
              <br />
              Bimbel Reng Kraksaan?
            </h2>

            <p className="text-blue-100 mt-5 text-base sm:text-lg max-w-2xl leading-relaxed">
              Dapatkan konsultasi gratis, pemetaan kemampuan siswa, dan
              rekomendasi program belajar terbaik sesuai kebutuhan.
            </p>

            <div className="flex flex-wrap gap-4 mt-9">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 bg-white text-blue-700 px-7 py-3.5 rounded-xl font-bold shadow-md hover:bg-blue-50 transition-all hover:-translate-y-0.5"
              >
                Daftar Sekarang
                <ArrowRight size={18} />
              </Link>

              {waNumber && (
                <a
                  href={`https://wa.me/${waNumber}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 border border-white/80 px-7 py-3.5 rounded-xl font-semibold hover:bg-white/10 transition-colors"
                >
                  <Phone size={18} />
                  Konsultasi WhatsApp
                </a>
              )}
            </div>
          </div>

          {/* Background Decoration */}
          <div className="absolute right-[-100px] top-[-100px] w-[350px] h-[350px] bg-white/10 rounded-full pointer-events-none" />
          <div className="absolute right-[120px] bottom-[-120px] w-[250px] h-[250px] bg-white/10 rounded-full pointer-events-none" />
        </div>
      </div>
    </section>
  );
}