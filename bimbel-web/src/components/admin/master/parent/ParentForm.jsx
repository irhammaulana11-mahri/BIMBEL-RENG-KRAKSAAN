import { useState } from "react";
import { Info } from "lucide-react";
import LocationPicker from "../../../ui/LocationPicker";

const INPUT =
  "w-full rounded-xl border px-3.5 py-2 text-sm font-semibold text-gray-900 bg-white focus:outline-none focus:border-blue-500";
const LABEL = "block mb-1 text-[11px] font-bold text-gray-700 uppercase tracking-wider";
const HEADING = "text-xs font-black text-gray-400 uppercase tracking-wider";

function ErrorText({ children }) {
  return children ? <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{children}</p> : null;
}

export default function ParentForm({ id, initialData, errors = {}, onSubmit }) {
  const [form, setForm] = useState(() => ({
    full_name: initialData.full_name || "",
    phone: initialData.user?.phone || "",
    occupation: initialData.occupation || "",
    relationship: initialData.relationship || "",
    address: initialData.address || "",
    latitude: initialData.latitude ?? "",
    longitude: initialData.longitude ?? "",
  }));
  const children = initialData.students ?? [];

  const set = (values) => setForm((prev) => ({ ...prev, ...values }));
  const bind = (name) => ({
    id: `parent-${name}`,
    value: form[name],
    onChange: (e) => set({ [name]: e.target.value }),
    "aria-invalid": Boolean(errors[name]),
    className: `${INPUT} ${errors[name] ? "border-red-400" : "border-gray-200"}`,
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      ...form,
      latitude: form.latitude === "" ? null : form.latitude,
      longitude: form.longitude === "" ? null : form.longitude,
    });
  };

  return (
    <form id={id} onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="space-y-4">
        <h4 className={HEADING}>Data Diri</h4>
        <div>
          <label htmlFor="parent-full_name" className={LABEL}>Nama Lengkap *</label>
          <input {...bind("full_name")} type="text" required maxLength={100} />
          <ErrorText>{errors.full_name}</ErrorText>
        </div>
        <div>
          <label htmlFor="parent-phone" className={LABEL}>No. WhatsApp / HP *</label>
          <input {...bind("phone")} type="tel" required maxLength={20} pattern="[0-9+\- ]{8,20}" title="Angka, spasi, + atau - (8-20 karakter)" placeholder="081234567890" />
          <ErrorText>{errors.phone}</ErrorText>
        </div>
        <fieldset>
          <legend className={LABEL}>Hubungan</legend>
          <div className="flex gap-6 py-1">
            {[["orang_tua", "Orang Tua"], ["wali", "Wali"]].map(([value, label]) => (
              <label key={value} className="flex items-center gap-2 text-sm font-semibold text-gray-900 cursor-pointer">
                <input type="radio" name="relationship" value={value} checked={form.relationship === value} onChange={() => set({ relationship: value })} />
                {label}
              </label>
            ))}
          </div>
          <ErrorText>{errors.relationship}</ErrorText>
        </fieldset>
        <div>
          <label htmlFor="parent-occupation" className={LABEL}>Pekerjaan</label>
          <input {...bind("occupation")} type="text" maxLength={100} />
          <ErrorText>{errors.occupation}</ErrorText>
        </div>
      </div>

      <div className="space-y-4">
        <h4 className={HEADING}>Alamat Rumah</h4>
        <div>
          <label htmlFor="parent-address" className={LABEL}>Alamat</label>
          <textarea {...bind("address")} rows={2} />
          <ErrorText>{errors.address}</ErrorText>
        </div>
        <div>
          <LocationPicker
            label="Titik Rumah"
            radius={100}
            height={200}
            value={{ latitude: form.latitude, longitude: form.longitude }}
            onChange={set}
          />
          <ErrorText>{errors.latitude || errors.longitude}</ErrorText>
        </div>
        <div className="flex gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
          <Info size={15} className="mt-0.5 shrink-0 text-blue-600" />
          {children.length === 0 ? (
            <p>Belum ada anak terhubung. Alamat akan dipakai saat anak didaftarkan.</p>
          ) : (
            <div>
              <p>Alamat & titik rumah ini juga dipakai untuk (absen GPS les privat):</p>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {children.map((child) => (
                  <li key={child.id} className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-bold text-slate-800">
                    {child.full_name}
                    {child.education_level && (
                      <span className="font-semibold text-slate-400"> · {child.education_level} {child.grade}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
