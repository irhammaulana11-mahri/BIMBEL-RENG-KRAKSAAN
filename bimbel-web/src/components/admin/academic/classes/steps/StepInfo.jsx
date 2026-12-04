import { applyPackage } from "@/utils/classRoom";

const LABEL = "text-[11px] font-bold text-gray-700 uppercase tracking-wider";
const INPUT = "w-full mt-1 rounded-xl border px-3.5 py-2 text-sm font-semibold text-gray-900 bg-white focus:outline-none focus:border-blue-500 disabled:bg-gray-100 disabled:text-gray-400";
const border = (error) => `${INPUT} ${error ? "border-rose-400" : "border-gray-200"}`;
const TYPE_LABEL = { REGULER: "Reguler (di gedung)", PRIVATE: "Private (di rumah siswa)", ONLINE: "Online" };

export default function StepInfo({ form, set, errors, packages, levels, locations }) {
  const field = (name) => ({
    value: form[name],
    onChange: (e) => set({ [name]: e.target.value }),
    "aria-invalid": Boolean(errors[name]),
    className: border(errors[name]),
  });
  // Yang nonaktif hanya ditawarkan bila memang sedang dipakai kelas ini
  const usable = (list, selected) => list.filter((item) => item.is_active !== false || String(item.id) === selected);
  const gradeOptions = levels.filter(
    (l) => !form.education_level || String(l.education_level).toUpperCase() === form.education_level.toUpperCase()
  );
  const regular = form.class_type === "REGULER";

  return (
    <div className="space-y-3">
      <label className="block">
        <span className={LABEL}>Paket Belajar</span>
        <select
          value={form.package_id}
          onChange={(e) => set((prev) => applyPackage(prev, packages.find((p) => String(p.id) === e.target.value), levels))}
          className={border(errors.package_id)}
        >
          <option value="">Pilih paket</option>
          {usable(packages, form.package_id).map((p) => (
            <option key={p.id} value={p.id}>{p.package_name} ({p.education_level} - {p.class_type})</option>
          ))}
        </select>
        <ErrorText>{errors.package_id}</ErrorText>
        {form.class_type && (
          <p className="text-xs text-gray-500 mt-1">
            {TYPE_LABEL[form.class_type] ?? form.class_type} · jenjang {form.education_level || "-"} · {form.meeting_per_month || "-"} pertemuan/bulan · {form.duration_minutes || "-"} menit
          </p>
        )}
        <ErrorText>{errors.meeting_per_month || errors.duration_minutes || errors.education_level || errors.class_type}</ErrorText>
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block">
          <span className={LABEL}>Kode Kelas</span>
          <input {...field("code")} maxLength={20} />
          <ErrorText>{errors.code}</ErrorText>
        </label>
        <label className="block sm:col-span-2">
          <span className={LABEL}>Nama Kelas</span>
          <input {...field("name")} maxLength={100} placeholder="Contoh: Reguler SD 1A" />
          <ErrorText>{errors.name}</ErrorText>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block">
          <span className={LABEL}>Tingkat Kelas</span>
          <select
            value={form.education_level_id}
            onChange={(e) => {
              const level = levels.find((l) => String(l.id) === e.target.value);
              set((prev) => ({ education_level_id: e.target.value, education_level: prev.education_level || level?.education_level || "" }));
            }}
            className={border(errors.education_level_id)}
          >
            <option value="">Pilih tingkat</option>
            {gradeOptions.map((l) => <option key={l.id} value={l.id}>{l.display_name || l.education_level}</option>)}
          </select>
          <ErrorText>{errors.education_level_id}</ErrorText>
        </label>
        <label className="block">
          <span className={LABEL}>Lokasi Gedung</span>
          <select {...field("learning_location_id")} disabled={!regular}>
            <option value="">{regular ? "Pilih lokasi" : "Tidak diperlukan"}</option>
            {usable(locations, form.learning_location_id).map((l) => <option key={l.id} value={l.id}>{l.location_name}</option>)}
          </select>
          <ErrorText>{errors.learning_location_id}</ErrorText>
        </label>
        <label className="block">
          <span className={LABEL}>Kapasitas Siswa</span>
          <input {...field("max_students")} type="number" min={1} max={100} />
          <ErrorText>{errors.max_students}</ErrorText>
        </label>
      </div>

      <label className="block">
        <span className={LABEL}>Keterangan (opsional)</span>
        <textarea {...field("description")} rows={2} />
      </label>

      <label className="flex items-center gap-2 text-sm font-semibold text-gray-800 cursor-pointer">
        <input type="checkbox" checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} className="h-4 w-4 accent-blue-600" />
        Kelas aktif
      </label>
    </div>
  );
}

function ErrorText({ children }) {
  return children ? <p className="text-xs font-semibold text-rose-600 mt-1">{children}</p> : null;
}
