import { useEffect, useState } from "react";
import { assetUrl } from "@/config/env";
import { getCompanyProfile } from "@/services/public/websiteService";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";

export default function Navbar() {
  const [company, setCompany] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const loadCompany = async () => {
      try {
        const res = await getCompanyProfile();
        setCompany(res.data.data);
      } catch (err) {
        console.error(err);
      }
    };
    loadCompany();
  }, []);

  const navLinks = [
    { label: "Beranda", href: "/" },
    { label: "Paket", href: "/#packages" },
    { label: "Kegiatan", href: "/#activities" },
    { label: "Artikel", href: "/#articles" },
    { label: "Testimoni", href: "/#testimonials" },
    { label: "Tentang Kami", href: "/#about" },
    { label: "Aplikasi", href: "/unduh" },
  ];

  return (
    <nav className="bg-white/90 backdrop-blur-md border-b border-slate-100 shadow-xs sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 lg:px-8">
        <div className="h-20 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 flex-shrink-0">
            {company?.logo_url && (
              <img
                src={assetUrl(company.logo_url)}
                alt={company?.company_name || "Logo Bimbel"}
                className="h-11 w-auto rounded-lg object-contain"
              />
            )}
            <div>
              <span className="hidden md:block font-extrabold text-lg text-slate-900 tracking-tight whitespace-nowrap">
                {company?.company_name || "Bimbel Reng Kraksaan"}
              </span>
              <span className="md:hidden font-extrabold text-base text-slate-900">
                {company?.company_name || "Bimbel"}
              </span>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-4 xl:gap-7 mx-auto">
            {navLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="border border-slate-200 hover:border-blue-600 text-slate-700 hover:text-blue-600 px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="hidden sm:inline-flex bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm transition-colors"
            >
              Daftar
            </Link>

            <button
              type="button"
              aria-label={mobileOpen ? "Tutup Menu" : "Buka Menu"}
              className="lg:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden bg-white border-t border-slate-100 py-4">
            <div className="flex flex-col gap-2">
              {navLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="mt-2 sm:hidden text-center bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors"
              >
                Daftar Sekarang
              </Link>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}