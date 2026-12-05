import { FileText, PlayCircle, Link2, Image, Presentation, CheckCircle2, ExternalLink } from "lucide-react";
import { openMaterial } from "@/services/academic/materialService";
import { materialTarget } from "@/utils/material";
import { MATERIAL_TYPE } from "@/services/student/learningService";
import { formatSessionDate } from "@/services/parent/parentService";

const ICONS = { DOCUMENT: FileText, PRESENTATION: Presentation, IMAGE: Image, VIDEO: PlayCircle, LINK: Link2 };

export default function MaterialItem({ material, compact = false }) {
  const Icon = ICONS[material.material_type] || FileText;
  const openable = Boolean(materialTarget(material));

  return (
    <div className={`flex items-start justify-between gap-3 ${compact ? "py-2" : "p-3 border border-gray-100 rounded-xl bg-white"}`}>
      <div className="flex items-start gap-3 min-w-0">
        <div className="p-2 rounded-lg bg-blue-50 text-blue-600 shrink-0"><Icon size={18} /></div>
        <div className="min-w-0">
          <p className="font-bold text-gray-900 text-sm">{material.title}</p>
          <p className="text-[11px] text-gray-400">
            {MATERIAL_TYPE[material.material_type] || material.material_type}
            {material.duration_minutes ? ` • ${material.duration_minutes} menit` : ""}
            {compact && material.subject_name ? ` • ${material.subject_name}` : ""}
          </p>
          {!compact && material.description && <p className="text-xs text-gray-500 mt-1 line-clamp-2">{material.description}</p>}
          {material.covered_at && (
            <p className="text-[11px] text-emerald-700 font-semibold mt-1 flex items-center gap-1"><CheckCircle2 size={12} /> Dibahas di kelas {formatSessionDate(material.covered_at, { day: "numeric", month: "short" })}</p>
          )}
        </div>
      </div>
      <button
        onClick={() => openMaterial(material)}
        disabled={!openable}
        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 disabled:opacity-40"
      >
        <ExternalLink size={13} /> Buka
      </button>
    </div>
  );
}
