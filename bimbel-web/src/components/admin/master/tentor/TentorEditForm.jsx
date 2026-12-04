import { useState } from "react";
import DateField from "../../../ui/DateField";
import { SPECIALIZATIONS, toTentorEditForm } from "@/utils/tentor";

const INPUT =
  "w-full rounded-xl border px-3.5 py-2 text-sm font-semibold text-gray-900 bg-white focus:outline-none focus:border-blue-500";
const LABEL = "block mb-1 text-[11px] font-bold text-gray-700 uppercase tracking-wider";
const HEADING = "text-xs font-black text-gray-400 uppercase tracking-wider";

function ErrorText({ children }) {
  return children ? <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{children}</p> : null;
}

export default function TentorEditForm({ id, tentor, errors = {}, onSubmit }) {
  const [form, setForm] = useState(() => toTentorEditForm(tentor));

  const set = (values) => setForm((prev) => ({ ...prev, ...values }));
  const border = (error) => `${INPUT} ${error ? "border-red-400" : "border-gray-200"}`;
  const bind = (name) => ({
    id: `tentor-${name}`,
    value: form[name],
    onChange: (e) => set({ [name]: e.target.value }),
    "aria-invalid": Boolean(errors[name]),
    className: border(errors[name]),
  });
  // Spesialisasi lama di luar daftar tetap ditampilkan, tidak diganti diam-diam
  const legacy = form.specialization && !SPECIALIZATIONS.some((s) => s.value === form.specialization);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form id={id} onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="space-y-4">
        <h4 className={HEADING}>Data Diri</h4>
        <div>
          <label htmlFor="tentor-name" className={LABEL}>Nama Lengkap *</label>
          <input {...bind("name")} type="text" required maxLength={100} />
          <ErrorText>{errors.name}</ErrorText>
        </div>
        <div>
          <label htmlFor="tentor-nik" className={LABEL}>NIK *</label>
          <input
            {...bind("nik")}
            onChange={(e) => set({ nik: e.target.value.replace(/\D/g, "") })}
            type="text" required inputMode="numeric" pattern="\d{16}" maxLength={16} title="NIK harus 16 angka sesuai KTP"
          />
          <ErrorText>{errors.nik}</ErrorText>
        </div>
        <fieldset>
          <legend className={LABEL}>Jenis Kelamin *</legend>
          <div className="flex gap-6 py-1">
            {[["L", "Laki-laki"], ["P", "Perempuan"]].map(([value, label]) => (
              <label key={value} className="flex items-center gap-2 text-sm font-semibold text-gray-900 cursor-pointer">
                <input type="radio" name="gender" required value={value} checked={form.gender === value} onChange={() => set({ gender: value })} />
                {label}
              </label>
            ))}
          </div>
          <ErrorText>{errors.gender}</ErrorText>
        </fieldset>
        <div>
          <label htmlFor="tentor-birth_date" className={LABEL}>Tanggal Lahir *</label>
          <DateField
            id="tentor-birth_date" required
            value={form.birth_date}
            onChange={(birth_date) => set({ birth_date })}
            minDate={new Date(1940, 0, 1)}
            maxDate={new Date()}
            className={border(errors.birth_date)}
          />
          <ErrorText>{errors.birth_date}</ErrorText>
        </div>
        <div>
          <label htmlFor="tentor-address" className={LABEL}>Alamat Domisili</label>
          <textarea {...bind("address")} rows={2} />
          <ErrorText>{errors.address}</ErrorText>
        </div>
      </div>

      <div className="space-y-4">
        <h4 className={HEADING}>Mengajar & Kontak</h4>
        <div>
          <label htmlFor="tentor-phone" className={LABEL}>No. WhatsApp *</label>
          <input {...bind("phone")} type="tel" required maxLength={20} pattern="[0-9+\- ]{8,20}" title="Angka, spasi, + atau - (8-20 karakter)" />
          <ErrorText>{errors.phone}</ErrorText>
        </div>
        <div>
          <label htmlFor="tentor-email" className={LABEL}>Email Login</label>
          <input id="tentor-email" type="email" readOnly value={form.email} className={`${INPUT} border-gray-200 !bg-gray-100 text-gray-500 cursor-not-allowed`} />
          <ErrorText>{errors.email}</ErrorText>
        </div>
        <div>
          <label htmlFor="tentor-education" className={LABEL}>Pendidikan Terakhir *</label>
          <input {...bind("education")} type="text" required maxLength={150} placeholder="Contoh: S1 Pendidikan Matematika" />
          <ErrorText>{errors.education}</ErrorText>
        </div>
        <div>
          <label htmlFor="tentor-specialization" className={LABEL}>Spesialisasi *</label>
          <select {...bind("specialization")} required>
            <option value="">-- Pilih Spesialisasi --</option>
            {legacy && <option value={form.specialization}>{form.specialization} (data lama)</option>}
            {SPECIALIZATIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <ErrorText>{errors.specialization}</ErrorText>
        </div>
        <div>
          <label htmlFor="tentor-joining_date" className={LABEL}>Tanggal Bergabung</label>
          <DateField
            id="tentor-joining_date"
            value={form.joining_date}
            onChange={(joining_date) => set({ joining_date })}
            minDate={new Date(2000, 0, 1)}
            maxDate={new Date(new Date().getFullYear() + 1, 11, 31)}
            className={border(errors.joining_date)}
          />
          <ErrorText>{errors.joining_date}</ErrorText>
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm font-semibold text-gray-900 cursor-pointer">
            <input type="checkbox" checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />
            Aktif (dapat diberi jadwal & mapel)
          </label>
          <ErrorText>{errors.is_active}</ErrorText>
        </div>
      </div>
    </form>
  );
}
