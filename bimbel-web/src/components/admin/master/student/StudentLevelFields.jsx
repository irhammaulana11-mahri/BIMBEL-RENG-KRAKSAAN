import { useEffect, useState } from "react";
import SearchSelect from "../../../ui/SearchSelect";
import { getEducationLevels } from "../../../../services/admin/educationLevelService";
import { LEGACY_LEVEL } from "@/utils/student";

/** Master tingkat kelas (termasuk nonaktif agar data lama tetap terbaca). */
export function useEducationLevels() {
  const [levels, setLevels] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getEducationLevels({ perPage: 200 })
      .then((res) => setLevels(res.data.data))
      .catch(() => setFailed(true));
  }, []);

  return { levels, failed };
}

/** Pilihan untuk dropdown: tingkat aktif + tingkat yang sedang dipakai. */
export function levelOptions(levels, currentId, student) {
  const options = levels
    .filter((l) => l.is_active || l.id === currentId)
    .map((l) => ({ value: l.id, label: l.display_name }));

  if (currentId === LEGACY_LEVEL) {
    options.unshift({ value: LEGACY_LEVEL, label: `${student.education_level || ""} ${student.grade || ""} (data lama)`.trim() });
  }

  return options;
}

export function RombelAvailable({ levels, levelId, children }) {
  const level = levels.find((l) => l.id === levelId);

  return level && level.education_level?.toUpperCase() !== "TK" ? children : null;
}

export function LevelSelect({ id, value, onChange, options, className }) {
  return (
    <SearchSelect
      id={id}
      required
      value={value}
      onChange={onChange}
      options={options}
      placeholder="-- Pilih Tingkat Kelas --"
      className={className}
    />
  );
}
