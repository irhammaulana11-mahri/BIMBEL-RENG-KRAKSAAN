import { Pencil } from "lucide-react";
import { studentLimit } from "@/utils/classRoom";

/** Ringkasan sebelum disimpan; tiap bagian punya tombol kembali ke langkahnya. */
export default function StepReview({ form, packages, levels, locations, onJump }) {
  const find = (list, id) => list.find((item) => String(item.id) === String(id));
  const limit = studentLimit(form);
  const location = form.class_type === "REGULER" ? find(locations, form.learning_location_id)?.location_name || "-" : "Tidak diperlukan";

  return (
    <div className="space-y-3">
      <Section title="Info Kelas" onEdit={() => onJump(1)}>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
          <Item label="Kode & Nama" value={`${form.code} · ${form.name}`} />
          <Item label="Paket" value={find(packages, form.package_id)?.package_name} />
          <Item label="Jenis & Tingkat" value={`${form.class_type || "-"} · ${find(levels, form.education_level_id)?.display_name || form.education_level || "-"}`} />
          <Item label="Lokasi" value={location} />
          <Item label="Pertemuan" value={`${form.meeting_per_month || "-"} per bulan · ${form.duration_minutes || "-"} menit`} />
          <Item label="Status" value={form.is_active ? "Aktif" : "Nonaktif"} />
        </dl>
      </Section>

      <Section title="Mapel & Tentor" onEdit={() => onJump(2)}>
        {form.subjects.length === 0 ? <p className="text-sm text-gray-400">Belum ada mata pelajaran.</p> : (
          <ul className="divide-y divide-gray-100">
            {form.subjects.map((s) => (
              <li key={s.subject_id} className="flex justify-between gap-3 py-1.5 text-sm">
                <span className="font-bold text-gray-900">{s.subject_name}</span>
                <span className={s.tentor_id ? "text-gray-700" : "font-semibold text-amber-700"}>{s.tentor_id ? s.tentor_name || "Tentor tersimpan" : "Belum ada tentor"}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Siswa" onEdit={() => onJump(4)}>
        <p className="text-sm font-bold text-gray-900">{form.student_ids.length} siswa{Number.isFinite(limit) ? ` dari kapasitas ${limit}` : ""}</p>
      </Section>
    </div>
  );
}

function Section({ title, onEdit, children }) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-slate-50/60 p-4">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-500">{title}</h4>
        <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline cursor-pointer"><Pencil size={12} /> Ubah</button>
      </div>
      {children}
    </section>
  );
}

function Item({ label, value }) {
  return (
    <div>
      <dt className="text-[11px] text-gray-400">{label}</dt>
      <dd className="text-sm font-bold text-gray-900">{value || "-"}</dd>
    </div>
  );
}
