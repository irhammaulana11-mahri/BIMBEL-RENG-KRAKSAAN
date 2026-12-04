import { useState } from "react";
import { Info } from "lucide-react";
import LocationPicker from "../../../ui/LocationPicker";
import DateField from "../../../ui/DateField";
import { LevelSelect, RombelAvailable, levelOptions, useEducationLevels } from "./StudentLevelFields";
import { fromStudentLevel, toStudentLevel } from "@/utils/student";

const INPUT =
  "w-full rounded-xl border px-3.5 py-2 text-sm font-semibold text-gray-900 bg-white focus:outline-none focus:border-blue-500";
const LABEL = "block mb-1 text-[11px] font-bold text-gray-700 uppercase tracking-wider";
const HEADING = "text-xs font-black text-gray-400 uppercase tracking-wider";

function ErrorText({ children }) {
  return children ? <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{children}</p> : null;
}

export default function StudentEditForm({ id, initialData, errors = {}, onSubmit }) {
  const [form, setForm] = useState(() => ({
    full_name: initialData.full_name || "",
    gender: initialData.gender || "",
    birth_date: initialData.birth_date || "",
    education_level: initialData.education_level || "",
    grade: initialData.grade || "",
    school_name: initialData.school_name || "",
    is_active: initialData.is_active ?? true,
    home_address: initialData.home_address || "",
    home_latitude: initialData.home_latitude ?? "",
    home_longitude: initialData.home_longitude ?? "",
  }));
  const { levels, failed } = useEducationLevels();
  // null = belum diubah admin, mengikuti data murid
  const [levelEdit, setLevelEdit] = useState(null);
  const level = levelEdit ?? fromStudentLevel(levels, initialData);
  const parentName = initialData.parent?.full_name;

  const set = (values) => setForm((prev) => ({ ...prev, ...values }));
  const border = (error) => `${INPUT} ${error ? "border-red-400" : "border-gray-200"}`;
  const bind = (name) => ({
    id: `student-${name}`,
    value: form[name],
    onChange: (e) => set({ [name]: e.target.value }),
    "aria-invalid": Boolean(errors[name]),
    className: border(errors[name]),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      ...form,
      // Teks lama hanya ditulis ulang bila admin memang mengubah tingkat / rombel
      ...(levelEdit && toStudentLevel(levels, levelEdit.levelId, levelEdit.rombel, form)),
      birth_date: form.birth_date || null,
      home_latitude: form.home_latitude === "" ? null : form.home_latitude,
      home_longitude: form.home_longitude === "" ? null : form.home_longitude,
    });
  };

  return (
    <form id={id} onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="space-y-4">
        <h4 className={HEADING}>Data Murid</h4>
        <div>
          <label htmlFor="student-full_name" className={LABEL}>Nama Lengkap *</label>
          <input {...bind("full_name")} type="text" required maxLength={150} />
          <ErrorText>{errors.full_name}</ErrorText>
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
          <label htmlFor="student-birth_date" className={LABEL}>Tanggal Lahir</label>
          <DateField
            id="student-birth_date"
            value={form.birth_date}
            onChange={(birth_date) => set({ birth_date })}
            minDate={new Date(1970, 0, 1)}
            maxDate={new Date()}
            className={border(errors.birth_date)}
          />
          <ErrorText>{errors.birth_date}</ErrorText>
        </div>
        <div>
          <label htmlFor="student-level" className={LABEL}>Tingkat Kelas *</label>
          <LevelSelect
            id="student-level"
            value={level.levelId}
            onChange={(levelId) => setLevelEdit({ ...level, levelId })}
            options={levelOptions(levels, level.levelId, initialData)}
            className={border(errors.education_level || errors.grade)}
          />
          <ErrorText>{failed ? "Daftar tingkat kelas gagal dimuat. Tutup lalu buka kembali." : errors.education_level || errors.grade}</ErrorText>
        </div>
        <RombelAvailable levels={levels} levelId={level.levelId}>
          <div>
            <label htmlFor="student-rombel" className={LABEL}>Rombel</label>
            <input
              id="student-rombel"
              type="text"
              maxLength={5}
              value={level.rombel}
              onChange={(e) => setLevelEdit({ ...level, rombel: e.target.value })}
              placeholder="Opsional, mis. A"
              className={border()}
            />
          </div>
        </RombelAvailable>
        <div>
          <label htmlFor="student-school_name" className={LABEL}>Nama Sekolah</label>
          <input {...bind("school_name")} type="text" maxLength={150} placeholder="Contoh: MI Nahdlatul Ulama" />
          <ErrorText>{errors.school_name}</ErrorText>
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm font-semibold text-gray-900 cursor-pointer">
            <input type="checkbox" checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />
            Aktif (dapat mengikuti kelas)
          </label>
          <ErrorText>{errors.is_active}</ErrorText>
        </div>
      </div>

      <div className="space-y-4">
        <h4 className={HEADING}>Rumah (Les Privat)</h4>
        <div>
          <label htmlFor="student-home_address" className={LABEL}>Alamat</label>
          <textarea {...bind("home_address")} rows={2} maxLength={500} placeholder="Jl. ..., RT/RW, Desa, Kecamatan" />
          <ErrorText>{errors.home_address}</ErrorText>
        </div>
        <div>
          <LocationPicker
            label="Titik Rumah"
            radius={100}
            height={200}
            value={{ latitude: form.home_latitude, longitude: form.home_longitude }}
            onChange={({ latitude, longitude }) => set({ home_latitude: latitude, home_longitude: longitude })}
          />
          <ErrorText>{errors.home_latitude || errors.home_longitude}</ErrorText>
        </div>
        <div className="flex gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
          <Info size={15} className="mt-0.5 shrink-0 text-blue-600" />
          <p>
            Dipakai untuk absen GPS les privat.{" "}
            {parentName
              ? <>Perubahan di sini juga memperbarui alamat wali <b className="text-slate-800">{parentName}</b> dan saudara kandungnya.</>
              : "Murid ini belum terhubung dengan orang tua / wali."}
          </p>
        </div>
      </div>
    </form>
  );
}
