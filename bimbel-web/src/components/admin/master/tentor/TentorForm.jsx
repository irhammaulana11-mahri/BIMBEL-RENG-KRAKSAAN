import { useState } from "react";
import { User, GraduationCap, ShieldCheck, Eye, EyeOff, Plus, X } from "lucide-react";
import { generatePassword } from "@/utils/tentor";
import DateField from "../../../ui/DateField";

const INPUT =
  "w-full min-w-0 rounded-xl border px-3.5 py-2 text-sm font-semibold text-gray-900 bg-white focus:outline-none focus:border-blue-500";
const SMALL_BUTTON =
  "shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 hover:bg-gray-50 cursor-pointer";

function Section({ icon: Icon, title, children }) {
  return (
    <section className="space-y-4 bg-slate-50/50 p-5 rounded-2xl border border-slate-100">
      <div className="flex items-center gap-2 border-b border-gray-200/60 pb-2.5">
        <Icon className="text-blue-600" size={18} />
        <h3 className="text-xs font-black text-gray-900 uppercase tracking-wider">{title}</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">{children}</div>
    </section>
  );
}

function Field({ id, label, required, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="mt-1">{children}</div>
      {error ? (
        <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>
      )}
    </div>
  );
}

export default function TentorForm({ formData, errors, onChange, onRemoveSubject, onOpenSubjectModal }) {
  const [showPassword, setShowPassword] = useState(false);

  // Atribut yang sama untuk semua isian teks & pilihan
  const bind = (name) => ({
    id: `tentor-${name}`,
    name: `tentor-${name}`,
    value: formData[name],
    onChange: (e) => onChange(name, e.target.value),
    "aria-invalid": Boolean(errors[name]),
    className: `${INPUT} ${errors[name] ? "border-red-400" : "border-gray-200"}`,
  });
  const meta = (name, label) => ({ id: `tentor-${name}`, label, error: errors[name] });

  return (
    <div className="space-y-6">
      <Section icon={User} title="1. Biodata">
        <Field {...meta("name", "Nama Lengkap")} required>
          <input {...bind("name")} type="text" required maxLength={100} autoComplete="off" placeholder="Contoh: Fitriyah Dewi, S.Pd." />
        </Field>
        <Field {...meta("nik", "NIK")} required hint="16 angka sesuai KTP">
          <input
            {...bind("nik")}
            type="text" required inputMode="numeric" pattern="\d{16}" maxLength={16} title="NIK harus 16 angka"
            autoComplete="off" placeholder="3513..."
            onChange={(e) => onChange("nik", e.target.value.replace(/\D/g, ""))}
          />
        </Field>
        <Field {...meta("birth_date", "Tanggal Lahir")} required>
          <DateField
            id="tentor-birth_date"
            required
            value={formData.birth_date}
            onChange={(value) => onChange("birth_date", value)}
            minDate={new Date(1940, 0, 1)}
            maxDate={new Date()}
            ariaInvalid={errors.birth_date ? "true" : "false"}
            className={bind("birth_date").className}
          />
        </Field>
        <Field {...meta("gender", "Jenis Kelamin")} required>
          <div className="flex gap-6 py-2">
            {[["L", "Laki-Laki"], ["P", "Perempuan"]].map(([value, label]) => (
              <label key={value} className="flex items-center gap-2 text-sm font-semibold text-gray-900 cursor-pointer">
                <input
                  type="radio" name="tentor-gender" value={value} required
                  checked={formData.gender === value}
                  onChange={() => onChange("gender", value)}
                />
                {label}
              </label>
            ))}
          </div>
        </Field>
        <Field {...meta("phone", "No. WhatsApp / HP")} required>
          <input {...bind("phone")} type="tel" required maxLength={20} autoComplete="off" placeholder="081234567890" />
        </Field>
        <Field {...meta("address", "Alamat Domisili")}>
          <input {...bind("address")} type="text" autoComplete="off" placeholder="Jl. Merdeka No. 45, Kraksaan" />
        </Field>
      </Section>

      <Section icon={GraduationCap} title="2. Kualifikasi & Mata Pelajaran">
        <Field {...meta("education", "Pendidikan Terakhir")} required>
          <input {...bind("education")} type="text" required maxLength={150} placeholder="Contoh: S1 Pendidikan Matematika" />
        </Field>
        <Field {...meta("specialization", "Spesialisasi")} required>
          <select {...bind("specialization")} required>
            <option value="">-- Pilih Spesialisasi --</option>
            <option value="SAINTEK">Saintek (IPA/MTK/Sains)</option>
            <option value="SOSHUM">Soshum (IPS/Sosial)</option>
            <option value="BAHASA">Bahasa & Literasi</option>
            <option value="UMUM">Umum / Semua Jenjang</option>
          </select>
        </Field>

        <div className="col-span-full">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">
              Mata Pelajaran ({formData.selectedSubjects.length})
            </p>
            <button type="button" onClick={onOpenSubjectModal} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl cursor-pointer">
              <Plus size={14} /> Pilih
            </button>
          </div>
          {formData.selectedSubjects.length === 0 ? (
            <p className="mt-2 text-xs text-gray-400">Belum ada mata pelajaran yang dipilih. Bisa dilengkapi nanti.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-2">
              {formData.selectedSubjects.map((subject) => (
                <li key={subject.id} className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white py-1 pl-2.5 pr-1 text-xs font-bold text-gray-800">
                  {subject.name}
                  <span className="font-semibold text-gray-400">· {subject.education_level?.display_name || subject.code}</span>
                  <button type="button" onClick={() => onRemoveSubject(subject)} aria-label={`Hapus ${subject.name}`} className="rounded p-0.5 text-gray-400 hover:bg-red-50 hover:text-red-500 cursor-pointer">
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      <Section icon={ShieldCheck} title="3. Akun Login">
        <Field {...meta("email", "Email (untuk login)")} required>
          <input {...bind("email")} type="email" required autoComplete="off" placeholder="fitriyah@gmail.com" />
        </Field>
        <Field {...meta("password", "Password Awal")} required hint="Minimal 6 karakter. Catat sebelum menyimpan.">
          <div className="flex gap-2">
            {/* new-password: cegah browser mengisikan password tersimpan milik admin */}
            <input {...bind("password")} type={showPassword ? "text" : "password"} required minLength={6} autoComplete="new-password" />
            <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} className={SMALL_BUTTON}>
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            <button type="button" onClick={() => { onChange("password", generatePassword()); setShowPassword(true); }} className={SMALL_BUTTON}>
              Buatkan
            </button>
          </div>
        </Field>
        <div className="self-center">
          <label className="flex items-center gap-2 text-sm font-semibold text-gray-900 cursor-pointer">
            <input type="checkbox" checked={formData.is_active} onChange={(e) => onChange("is_active", e.target.checked)} className="h-4 w-4" />
            Aktif <span className="font-medium text-gray-400">(dapat dijadwalkan mengajar)</span>
          </label>
        </div>
      </Section>
    </div>
  );
}
