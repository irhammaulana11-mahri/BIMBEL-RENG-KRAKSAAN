import PageMeta from "@/components/layout/PageMeta";
import { useState, useEffect } from "react";
import { login as loginApi } from "../../services/auth/authService";
import { redirectByRole } from "../../services/utils/redirectByRole";
import { getCompanyProfile } from "@/services/public/websiteService";
import { assetUrl } from "@/config/env";
import useAuth from "../../hooks/useAuth";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  Mail,
  Lock,
  LogIn,
  Eye,
  EyeOff,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import LoginMiniGames from "../../components/auth/LoginMiniGames";

import Toast from "../../components/ui/Toast";
import { useToast } from "../../hooks/useToast";
import { useForceLightTheme } from "../../context/ThemeContext";

const REMEMBERED_EMAIL_KEY = "bimbel_remembered_email";

const SESSION_MESSAGES = {
  idle: "Sesi berakhir karena tidak ada aktivitas.",
  expired: "Sesi login telah berakhir. Silakan masuk kembali.",
  unauthorized: "Anda tidak memiliki hak akses untuk halaman tersebut.",
};

const ROLES = ["Siswa", "Orang Tua", "Tentor", "Admin"];

export default function LoginPage() {
  useForceLightTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { toast, showSuccess, showError, hideToast } = useToast();

  const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY) || "";
  const [email, setEmail] = useState(savedEmail);
  const [rememberEmail, setRememberEmail] = useState(Boolean(savedEmail));
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [company, setCompany] = useState(null);

  const sessionNotice = SESSION_MESSAGES[location.state?.reason] || null;

  useEffect(() => {
    const loadCompany = async () => {
      try {
        const res = await getCompanyProfile();
        setCompany(res.data?.data || null);
      } catch (err) {
        console.error(err);
      }
    };
    loadCompany();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    hideToast();

    try {
      setLoading(true);
      if (rememberEmail && email) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }

      const response = await loginApi({ email, password });
      showSuccess("Autentikasi Berhasil! Selamat datang kembali.");
      const userRole = await login(response.data.token);

      // Beri jeda 1.2 detik agar user sempat membaca pesan Toast Sukses
      setTimeout(() => {
        redirectByRole(userRole, navigate);
      }, 1200);
    } catch (err) {
      console.error(err);
      showError(
        err.response?.data?.message ||
          "Kombinasi email atau kata sandi Anda salah."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 relative">
      <PageMeta title="Masuk" description="Masuk ke portal admin, tentor, orang tua, dan siswa Bimbel Reng Kraksaan." />
      <Toast {...toast} onClose={hideToast} />

      {/* SISI KIRI - BRANDING & MINI-GAME */}
      <div className="hidden lg:flex lg:flex-col lg:justify-between w-1/2 bg-slate-950 text-white relative px-10 py-8 xl:px-14 xl:py-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,0.28),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(99,102,241,0.22),transparent_45%)] pointer-events-none" />
        <div className="absolute inset-0 opacity-20 bg-[linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] bg-[size:48px_48px] pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3.5">
          {company?.logo_url ? (
            <img
              src={assetUrl(company.logo_url)}
              alt={company?.company_name || "Logo Bimbel"}
              className="h-11 w-11 object-contain rounded-xl bg-white p-1.5 shadow-md"
            />
          ) : (
            <div className="h-11 w-11 rounded-xl bg-brand-500 flex items-center justify-center font-black text-sm shadow-md">
              BRK
            </div>
          )}
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-blue-300">
              <Sparkles className="w-3.5 h-3.5" />
              Portal Terpadu
            </span>
            <h2 className="text-base font-extrabold tracking-tight">
              {company?.company_name || "Bimbel Reng Kraksaan"}
            </h2>
          </div>
        </div>

        <div className="relative z-10 w-full flex flex-col items-center space-y-5 my-auto py-4">
          <div className="text-center space-y-3 w-full">
            <h1 className="text-[clamp(1.15rem,1.8vw,1.85rem)] font-black tracking-tight leading-snug lg:whitespace-nowrap">
              Satu Pintu untuk{" "}
              <span className="bg-gradient-to-r from-blue-400 via-sky-300 to-indigo-300 bg-clip-text text-transparent">
                Belajar &amp; Memantau Prestasi
              </span>
            </h1>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {ROLES.map((roleLabel) => (
                <span
                  key={roleLabel}
                  className="px-3.5 py-1 rounded-full text-xs font-semibold bg-white/10 border border-white/15 text-slate-200"
                >
                  {roleLabel}
                </span>
              ))}
            </div>
          </div>

          <div className="max-w-[600px] mx-auto w-full">
            <LoginMiniGames />
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          &copy; {new Date().getFullYear()}{" "}
          {company?.company_name || "Bimbel Reng Kraksaan"} &bull; Portal
          Akademik &amp; Administrasi
        </p>
      </div>

      {/* SISI KANAN - FORM UTAMA */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md mb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200/90 px-3.5 py-1.5 text-xs font-semibold text-slate-600 shadow-xs hover:border-brand-300 hover:text-brand-600 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Beranda
          </Link>
        </div>

        <div className="w-full max-w-md bg-white p-7 sm:p-9 rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-200/70">
          {/* Identitas Mobile */}
          <div className="flex lg:hidden items-center justify-center gap-2.5 mb-5 pb-5 border-b border-slate-100">
            {company?.logo_url && (
              <img
                src={assetUrl(company.logo_url)}
                alt={company?.company_name || "Logo"}
                className="h-9 w-9 object-contain rounded-lg"
              />
            )}
            <span className="font-extrabold text-sm text-slate-900">
              {company?.company_name || "Bimbel Reng Kraksaan"}
            </span>
          </div>

          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 border border-brand-100 px-3 py-1 text-[11px] font-bold text-brand-600 mb-3">
              Portal Akun
            </span>
            <h2 className="text-2xl font-black tracking-tight text-slate-900">
              Masuk ke Portal
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Gunakan email dan kata sandi akun Bimbel Anda
            </p>
          </div>

          {sessionNotice && (
            <div className="mb-5 bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span className="font-medium leading-relaxed">
                {sessionNotice}
              </span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-semibold text-slate-700"
              >
                Alamat Email
              </label>
              <div className="relative mt-1.5">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white border border-slate-300/90 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/12 font-medium text-slate-800 transition-all"
                  placeholder="nama@email.com"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-slate-700"
              >
                Kata Sandi
              </label>
              <div className="relative mt-1.5">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white border border-slate-300/90 rounded-xl pl-10 pr-11 py-3 text-sm focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/12 font-medium text-slate-800 transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberEmail}
                onChange={(e) => setRememberEmail(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Ingat email saya
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white py-3.5 rounded-xl text-sm font-bold transition-all shadow-md shadow-brand-500/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Memproses Masuk...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Masuk ke Portal
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-1.5">
            <p className="text-xs text-slate-500">
              Lupa kata sandi? Hubungi Admin Bimbel Reng Kraksaan.
            </p>
            <p className="text-xs text-slate-500">
              Calon siswa baru?{" "}
              <Link
                to="/register"
                className="font-bold text-brand-600 hover:underline"
              >
                Daftar Program Bimbel
              </Link>
            </p>
            <p className="text-xs text-slate-500">
              Pakai HP Android?{" "}
              <Link to="/unduh" className="font-bold text-brand-600 hover:underline">
                Unduh Aplikasi
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
