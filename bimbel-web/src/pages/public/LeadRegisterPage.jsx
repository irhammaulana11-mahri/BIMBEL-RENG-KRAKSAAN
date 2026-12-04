import PageMeta from "@/components/layout/PageMeta";
import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { getPackages, getCompanyProfile } from "@/services/public/websiteService";
import { submitLead } from "@/services/public/leadService";
import { assetUrl } from "@/config/env";
import {
  User,
  Phone,
  Mail,
  GraduationCap,
  FileText,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  CalendarDays,
  Clock,
  Sparkles,
  Send,
  Home,
  Building2,
  Video,
  Check,
  ShieldCheck,
} from "lucide-react";
import Toast from "../../components/ui/Toast";
import { useToast } from "../../hooks/useToast";
import { useForceLightTheme } from "../../context/ThemeContext";

function formatWhatsappNumber(rawPhone) {
  if (!rawPhone) return null;
  const digits = String(rawPhone).replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits.startsWith("62") ? digits : `62${digits}`;
}

const EDUCATION_LEVELS = [
  { value: "SD", label: "SD", desc: "Sekolah Dasar" },
  { value: "SMP", label: "SMP", desc: "Sekolah Menengah Pertama" },
  { value: "SMA", label: "SMA", desc: "Sekolah Menengah Atas" },
];

const CLASS_TYPE_META = {
  REGULER: { label: "Kelas Gedung", icon: Building2, badge: "bg-blue-50 text-blue-700" },
  PRIVATE: { label: "Home Visit", icon: Home, badge: "bg-emerald-50 text-emerald-700" },
  ONLINE: { label: "Kelas Online", icon: Video, badge: "bg-rose-50 text-rose-700" },
};

export default function LeadRegisterPage() {
  useForceLightTheme();
  const [packages, setPackages] = useState([]);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [submittedData, setSubmittedData] = useState(null);
  const [searchParams] = useSearchParams();
  const { toast, showSuccess, showError, hideToast } = useToast();

  const [form, setForm] = useState({
    parent_name: "",
    phone: "",
    email: "",
    student_name: "",
    education_level: "",
    package_id: "",
    notes: "",
  });

  useEffect(() => {
    const selectedPackage = searchParams.get("package");
    const loadInitialData = async () => {
      try {
        const [pkgRes, companyRes] = await Promise.all([
          getPackages(),
          getCompanyProfile().catch(() => null),
        ]);
        const packageData = pkgRes.data?.data || [];
        setPackages(packageData);
        setCompany(companyRes?.data?.data || null);

        if (selectedPackage) {
          const matched = packageData.find(
            (p) => String(p.id) === String(selectedPackage)
          );
          setForm((prev) => ({
            ...prev,
            package_id: selectedPackage,
            education_level: prev.education_level || matched?.education_level || "",
          }));
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadInitialData();
  }, [searchParams]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectEducation = (level) => {
    setForm((prev) => {
      const currentPkg = packages.find(
        (p) => String(p.id) === String(prev.package_id)
      );
      const keepPkg = currentPkg && currentPkg.education_level === level;
      return {
        ...prev,
        education_level: level,
        package_id: keepPkg ? prev.package_id : "",
      };
    });
  };

  const handleSelectPackage = (pkg) => {
    setForm((prev) => ({
      ...prev,
      package_id: String(pkg.id),
      education_level: prev.education_level || pkg.education_level || "",
    }));
  };

  const handleNextStep = () => {
    hideToast();
    if (!form.education_level) {
      showError("Silakan pilih jenjang pendidikan terlebih dahulu.");
      return;
    }
    if (!form.package_id) {
      showError("Silakan pilih paket belajar terlebih dahulu.");
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    hideToast();
    try {
      setLoading(true);
      await submitLead(form);

      const chosenPkg = packages.find(
        (item) => String(item.id) === String(form.package_id)
      );
      setSubmittedData({
        parent_name: form.parent_name,
        student_name: form.student_name,
        education_level: form.education_level,
        package_name: chosenPkg?.package_name || "-",
      });
      showSuccess(
        "Pendaftaran berhasil! Data Anda masuk ke sistem antrean tim kami."
      );

      setForm({
        parent_name: "",
        phone: "",
        email: "",
        student_name: "",
        education_level: "",
        package_id: "",
        notes: "",
      });
      setStep(1);
    } catch (err) {
      console.error(err);

      const responseMessage = err.response?.data?.message;
      const validationErrors = err.response?.data?.errors;

      if (validationErrors) {
        const firstErrorKey = Object.keys(validationErrors)[0];
        showError(validationErrors[firstErrorKey][0]);
      } else if (responseMessage) {
        showError(responseMessage);
      } else {
        showError(
          "Gagal mengirim data pendaftaran. Coba periksa kembali jaringan Anda."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const filteredPackages = form.education_level
    ? packages.filter((p) => p.education_level === form.education_level)
    : packages;

  const selectedPkg = packages.find(
    (item) => String(item.id) === String(form.package_id)
  );
  const waNumber = formatWhatsappNumber(company?.whatsapp);

  return (
    <section className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 py-8 lg:py-12">
      <PageMeta title="Pendaftaran" description="Daftar bimbingan belajar SD, SMP, atau SMA di Bimbel Reng Kraksaan: pilih jenjang dan paket." />
      <Toast {...toast} onClose={hideToast} />

      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        {/* Top Bar */}
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda
          </Link>

          <Link
            to="/login"
            className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors"
          >
            Sudah punya akun?{" "}
            <span className="text-blue-600 font-bold">Login</span>
          </Link>
        </div>

        {/* Header Branding & Progress */}
        <div className="bg-slate-950 text-white rounded-3xl p-6 sm:p-8 mb-6 shadow-xl relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-56 h-56 bg-blue-600/30 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-3.5">
              {company?.logo_url ? (
                <img
                  src={assetUrl(company.logo_url)}
                  alt={company?.company_name || "Logo Bimbel"}
                  className="h-12 w-12 rounded-xl bg-white p-1.5 object-contain shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-blue-600 flex items-center justify-center font-black text-sm shrink-0">
                  BRK
                </div>
              )}
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-blue-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  Pendaftaran Siswa Baru
                </span>
                <h1 className="text-xl sm:text-2xl font-black">
                  {company?.company_name || "Bimbel Reng Kraksaan"}
                </h1>
              </div>
            </div>

            {!submittedData && (
              <div className="flex items-center gap-3 bg-white/10 border border-white/15 rounded-2xl px-4 py-2.5 backdrop-blur-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      step === 1
                        ? "bg-blue-500 text-white"
                        : "bg-emerald-500 text-white"
                    }`}
                  >
                    {step > 1 ? <Check className="w-3.5 h-3.5" /> : "1"}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      step === 1 ? "text-white" : "text-slate-300"
                    }`}
                  >
                    Program
                  </span>
                </div>
                <div className="w-6 h-px bg-white/25" />
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      step === 2
                        ? "bg-blue-500 text-white"
                        : "bg-white/15 text-slate-300"
                    }`}
                  >
                    2
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      step === 2 ? "text-white" : "text-slate-400"
                    }`}
                  >
                    Data Diri
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* MAIN CARD */}
        {submittedData ? (
          <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-8 sm:p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Pendaftaran Berhasil Dikirim!
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-2 max-w-lg mx-auto leading-relaxed">
              Terima kasih,{" "}
              <span className="font-bold text-slate-800">
                {submittedData.parent_name}
              </span>
              . Data pendaftaran untuk{" "}
              <span className="font-bold text-slate-800">
                {submittedData.student_name}
              </span>{" "}
              sudah masuk ke sistem antrean kami.
            </p>

            <div className="mt-6 max-w-md mx-auto bg-slate-50 border border-slate-200/80 rounded-2xl p-4 text-left space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Jenjang</span>
                <span className="font-bold text-slate-800">
                  {submittedData.education_level}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Paket Dipilih</span>
                <span className="font-bold text-blue-600">
                  {submittedData.package_name}
                </span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {waNumber && (
                <a
                  href={`https://wa.me/${waNumber}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl text-sm font-bold shadow-sm transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  Konfirmasi via WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => setSubmittedData(null)}
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl text-sm font-bold shadow-sm transition-colors"
              >
                Daftarkan Siswa Lain
              </button>
              <Link
                to="/"
                className="inline-flex items-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-6 py-3 rounded-xl text-sm font-semibold transition-colors"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        ) : step === 1 ? (
          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-100 p-6 sm:p-8 lg:p-10 space-y-8">
            {/* Step 1A: Pilih Jenjang */}
            <div>
              <div className="mb-4">
                <span className="text-xs font-bold uppercase tracking-widest text-blue-600">
                  Langkah 1 dari 2
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
                  Pilih Jenjang Pendidikan
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {EDUCATION_LEVELS.map((lvl) => {
                  const active = form.education_level === lvl.value;
                  return (
                    <button
                      key={lvl.value}
                      type="button"
                      onClick={() => handleSelectEducation(lvl.value)}
                      className={`text-left p-4 rounded-2xl border-2 transition-all flex items-center gap-3.5 ${
                        active
                          ? "border-blue-600 bg-blue-50/70 shadow-sm"
                          : "border-slate-200 hover:border-blue-300 bg-white"
                      }`}
                    >
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                          active
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-extrabold text-base text-slate-900">
                          {lvl.label}
                        </div>
                        <div className="text-xs text-slate-500">{lvl.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 1B: Pilih Paket */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-900">
                    Pilih Paket Belajar
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500">
                    {form.education_level
                      ? `Menampilkan paket untuk jenjang ${form.education_level}`
                      : "Pilih jenjang di atas atau langsung pilih paket yang tersedia"}
                  </p>
                </div>
                {form.education_level && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, education_level: "" }))
                    }
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Tampilkan semua jenjang
                  </button>
                )}
              </div>

              {filteredPackages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  Belum ada paket tersedia untuk jenjang{" "}
                  <span className="font-bold">{form.education_level}</span>.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {filteredPackages.map((pkg) => {
                    const active = String(form.package_id) === String(pkg.id);
                    const typeMeta = CLASS_TYPE_META[pkg.class_type] || {
                      label: pkg.class_type || "Program",
                      icon: Building2,
                      badge: "bg-slate-100 text-slate-700",
                    };
                    const TypeIcon = typeMeta.icon;

                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => handleSelectPackage(pkg)}
                        className={`text-left p-5 rounded-2xl border-2 transition-all flex flex-col justify-between ${
                          active
                            ? "border-blue-600 bg-blue-50/50 shadow-md"
                            : "border-slate-200 hover:border-blue-300 bg-white"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${typeMeta.badge}`}
                            >
                              <TypeIcon className="w-3.5 h-3.5" />
                              {typeMeta.label}
                            </span>
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                                active
                                  ? "bg-blue-600 border-blue-600 text-white"
                                  : "border-slate-300 text-transparent"
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          </div>

                          <h4 className="font-extrabold text-base sm:text-lg text-slate-900">
                            {pkg.package_name}
                          </h4>
                          <p className="text-xs font-semibold text-slate-500 mt-0.5">
                            Jenjang {pkg.education_level}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
                          <div>
                            <span className="text-xl font-black text-blue-600">
                              Rp{" "}
                              {Number(pkg.default_price || 0).toLocaleString(
                                "id-ID"
                              )}
                            </span>
                            <span className="text-xs text-slate-500">
                              {" "}
                              / bulan
                            </span>
                          </div>
                          <div className="text-[11px] font-medium text-slate-500 text-right">
                            {pkg.meeting_per_month}x / bln •{" "}
                            {pkg.duration_minutes} mnt
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Gratis konsultasi penempatan • Tanpa biaya pendaftaran di awal
                </span>
              </div>
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-7 py-3.5 rounded-xl font-bold text-sm shadow-md shadow-blue-600/20 transition-all"
              >
                Lanjut ke Data Diri
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-100 p-6 sm:p-8 lg:p-10">
            {/* Ringkasan Paket Terpilih */}
            {selectedPkg && (
              <div className="mb-7 bg-blue-50/70 border border-blue-200/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                    Program Dipilih
                  </span>
                  <div className="font-extrabold text-sm sm:text-base text-slate-900">
                    {selectedPkg.package_name} ({selectedPkg.education_level})
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-slate-600 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="w-3.5 h-3.5 text-blue-600" />
                      {selectedPkg.meeting_per_month}x / bulan
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                      {selectedPkg.duration_minutes} menit
                    </span>
                    <span className="font-bold text-blue-700">
                      Rp{" "}
                      {Number(selectedPkg.default_price || 0).toLocaleString(
                        "id-ID"
                      )}
                      /bln
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-bold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 px-3.5 py-2 rounded-xl transition-colors"
                >
                  Ubah Paket
                </button>
              </div>
            )}

            <div className="mb-6">
              <span className="text-xs font-bold uppercase tracking-widest text-blue-600">
                Langkah 2 dari 2
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
                Lengkapi Data Orang Tua &amp; Siswa
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="reg-parent-name"
                  className="text-xs font-bold text-slate-700 uppercase tracking-wide"
                >
                  Nama Orang Tua / Wali
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    id="reg-parent-name"
                    type="text"
                    name="parent_name"
                    value={form.parent_name}
                    onChange={handleChange}
                    required
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 text-slate-800 transition-all"
                    placeholder="Contoh: Bapak Ahmad"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-phone"
                    className="text-xs font-bold text-slate-700 uppercase tracking-wide"
                  >
                    Nomor WhatsApp Aktif
                  </label>
                  <div className="relative mt-1.5">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                      <Phone className="w-4 h-4" />
                    </span>
                    <input
                      id="reg-phone"
                      type="tel"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      required
                      className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 text-slate-800 transition-all"
                      placeholder="08xxxxxxxxxx"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="text-xs font-bold text-slate-700 uppercase tracking-wide"
                  >
                    Email (Untuk Akun Portal)
                  </label>
                  <div className="relative mt-1.5">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                      <Mail className="w-4 h-4" />
                    </span>
                    <input
                      id="reg-email"
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      required
                      className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 text-slate-800 transition-all"
                      placeholder="nama@email.com"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-student-name"
                  className="text-xs font-bold text-slate-700 uppercase tracking-wide"
                >
                  Nama Calon Siswa
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    id="reg-student-name"
                    type="text"
                    name="student_name"
                    value={form.student_name}
                    onChange={handleChange}
                    required
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 text-slate-800 transition-all"
                    placeholder="Nama lengkap siswa"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-notes"
                  className="text-xs font-bold text-slate-700 uppercase tracking-wide"
                >
                  Catatan Khusus (Opsional)
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute top-3 left-3.5 text-slate-400">
                    <FileText className="w-4 h-4" />
                  </span>
                  <textarea
                    id="reg-notes"
                    rows={3}
                    name="notes"
                    value={form.notes}
                    onChange={handleChange}
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 text-slate-800 transition-all"
                    placeholder="Contoh: Preferensi jam belajar sore/malam, atau mata pelajaran yang ingin difokuskan..."
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center justify-center gap-2 border border-slate-200 hover:bg-slate-50 text-slate-700 px-6 py-3.5 rounded-xl font-semibold text-sm transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Kembali
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-8 py-3.5 rounded-xl font-bold text-sm transition-all shadow-md shadow-blue-600/20"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Mengirim Pendaftaran...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Kirim Pengajuan Pendaftaran
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs text-slate-500 text-center">
                Dengan mengirim formulir ini, Anda menyetujui{" "}
                <a href="/privasi" target="_blank" rel="noreferrer" className="font-bold text-blue-600 hover:underline">
                  Kebijakan Privasi
                </a>
                .
              </p>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
