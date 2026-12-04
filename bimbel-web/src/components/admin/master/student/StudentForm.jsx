import { Users, User, School, Info } from "lucide-react";
import { Section, Field } from "../../../ui/FormSection";
import SearchSelect from "../../../ui/SearchSelect";
import DateField from "../../../ui/DateField";
import { LevelSelect, RombelAvailable, levelOptions } from "./StudentLevelFields";

const INPUT =
  "w-full min-w-0 rounded-xl border px-3.5 py-2 text-sm font-semibold text-gray-900 bg-white focus:outline-none focus:border-blue-500";

const parentOption = (p) => ({ value: p.id, label: [p.full_name, p.user?.phone, p.user?.email].filter(Boolean).join(" · ") });

export default function StudentForm({ form, errors, parents, parentsLoading, levels, onChange }) {
  const parent = parents.find((p) => p.id === form.parent_id);
  const border = (name) => (errors[name] ? "border-red-400" : "border-gray-200");
  const meta = (name, label) => ({ id: `student-${name}`, label, error: errors[name] });
  const bind = (name) => ({
    id: `student-${name}`,
    name: `student-${name}`,
    value: form[name],
    onChange: (e) => onChange(name, e.target.value),
    autoComplete: "off",
    className: `${INPUT} ${border(name)}`,
  });

  return (
    <div className="space-y-6">
      <Section icon={Users} title="1. Orang Tua / Wali">
        <Field {...meta("parent_id", "Orang Tua / Wali")} required className="col-span-full">
          <SearchSelect
            id="student-parent_id"
            required
            value={form.parent_id}
            onChange={(value) => onChange("parent_id", value)}
            options={parents.map(parentOption)}
            placeholder={parentsLoading ? "Memuat data wali..." : "Cari nama, nomor HP, atau email wali..."}
            className={`${INPUT} ${border("parent_id")}`}
          />
        </Field>
        <div className="col-span-full flex gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
          <Info size={15} className="mt-0.5 shrink-0 text-blue-600" />
          {parent ? (
            <p>
              <strong className="text-slate-900">{parent.full_name}</strong> · {parent.students_count ?? parent.students?.length ?? 0} anak terdaftar.
              <br />
              Alamat & titik rumah murid mengikuti wali: {parent.address || "belum diisi"}.
            </p>
          ) : (
            <p>Alamat & titik rumah murid mengikuti wali yang dipilih.</p>
          )}
        </div>
      </Section>

      <Section icon={User} title="2. Biodata Murid">
        <Field {...meta("full_name", "Nama Lengkap")} required>
          <input {...bind("full_name")} type="text" required maxLength={150} placeholder="Nama lengkap murid" />
        </Field>
        <Field {...meta("gender", "Jenis Kelamin")} required>
          <div className="flex gap-6 py-2">
            {[["L", "Laki-Laki"], ["P", "Perempuan"]].map(([value, label]) => (
              <label key={value} className="flex items-center gap-2 text-sm font-semibold text-gray-900 cursor-pointer">
                <input type="radio" name="student-gender" value={value} required checked={form.gender === value} onChange={() => onChange("gender", value)} />
                {label}
              </label>
            ))}
          </div>
        </Field>
        <Field {...meta("birth_date", "Tanggal Lahir")}>
          <DateField
            id="student-birth_date"
            value={form.birth_date}
            onChange={(value) => onChange("birth_date", value)}
            minDate={new Date(1970, 0, 1)}
            maxDate={new Date()}
            className={`${INPUT} ${border("birth_date")}`}
          />
        </Field>
      </Section>

      <Section icon={School} title="3. Sekolah">
        <Field {...meta("levelId", "Tingkat Kelas")} error={errors.grade || errors.education_level} required>
          <LevelSelect
            id="student-levelId"
            value={form.levelId}
            onChange={(value) => onChange("levelId", value)}
            options={levelOptions(levels, form.levelId, {})}
            className={`${INPUT} ${border("grade")}`}
          />
        </Field>
        <RombelAvailable levels={levels} levelId={form.levelId}>
          <Field {...meta("rombel", "Rombel")} hint="Opsional, misalnya A atau IPA">
            <input {...bind("rombel")} type="text" maxLength={5} />
          </Field>
        </RombelAvailable>
        <Field {...meta("school_name", "Nama Sekolah")}>
          <input {...bind("school_name")} type="text" maxLength={150} placeholder="Contoh: SDN Patokan 1" />
        </Field>
      </Section>
    </div>
  );
}
