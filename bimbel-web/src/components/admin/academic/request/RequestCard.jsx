import { ArrowRight, Check, X, AlarmClock } from "lucide-react";
import { requestStatus } from "@/services/parent/parentService";
import { sessionDue, timeAgo } from "@/utils/requests";

const TONES = {
  ok: "text-emerald-700",
  warn: "text-amber-700",
  danger: "text-rose-700",
  muted: "text-gray-500",
};

/**
 * Kartu satu pengajuan: siapa & sesi mana, kotak "semula -> usulan", alasan, lalu status & tombol keputusan.
 * state null = sudah diputuskan. children: baris tambahan di bawah kotak usulan.
 */
export default function RequestCard({ request: r, meta, from, to, toLabel = "Usulan", state, extra, onDecide, children }) {
  const due = r.status === "PENDING" ? sessionDue(r.session?.session_date, r.session?.start_time) : null;

  return (
    <article className="border border-gray-200 rounded-2xl p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-gray-900">
            {r.session?.subject_name} · {r.session?.class_name}
            <span className="ml-2 text-xs font-semibold text-gray-500">{meta}</span>
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.requester_type === "PARENT" ? "bg-purple-50 text-purple-700" : "bg-sky-50 text-sky-700"}`}>{r.requester_type === "PARENT" ? "Orang Tua" : "Tentor"}</span>
            <span><b className="text-gray-700">{r.requester_name}</b>{r.student_name && ` (wali ${r.student_name})`} · diajukan <span title={r.created_at}>{timeAgo(r.created_at)}</span></span>
          </p>
        </div>
        {due ? (
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${due.urgent ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>
            <AlarmClock size={13} /> {due.label}
          </span>
        ) : (
          <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${requestStatus(r)?.className}`}>{requestStatus(r)?.label}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {from && (
          <>
            <div className="rounded-xl border border-gray-200 px-3 py-2">
              <p className="text-[10px] font-black uppercase tracking-wide text-gray-400">Semula</p>
              <div className="text-sm font-semibold text-gray-600">{from}</div>
            </div>
            <ArrowRight size={16} className="text-gray-400" />
          </>
        )}
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2">
          <p className="text-[10px] font-black uppercase tracking-wide text-blue-600">{toLabel}</p>
          <div className="text-sm font-bold text-gray-900">{to}</div>
        </div>
        {extra}
      </div>

      {children}
      <p className="text-sm text-gray-600">“{r.reason}”</p>
      {r.review_note && <p className="text-xs text-gray-500">Catatan: {r.review_note}{r.reviewer_name ? ` — ${r.reviewer_name}, ${r.reviewed_at}` : r.reviewed_at ? ` — otomatis, ${r.reviewed_at}` : ""}</p>}

      {state && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-t border-gray-100 pt-3">
          <div className={`text-xs ${TONES[state.tone]}`}>
            <p className="font-bold">{state.tone === "ok" ? "✓" : "⚠"} {state.label}</p>
            {state.details?.map((detail) => <p key={detail} className="mt-0.5">• {detail}</p>)}
          </div>
          <div className="flex justify-end gap-2 shrink-0">
            <button type="button" onClick={() => onDecide("reject")} className="px-4 py-2 border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"><X size={14} /> Tolak</button>
            <button type="button" onClick={() => onDecide("approve")} disabled={!r.can_approve} className="px-4 py-2 bg-emerald-600 enabled:hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 enabled:cursor-pointer disabled:opacity-40"><Check size={14} /> Setujui</button>
          </div>
        </div>
      )}
      {r.can_revoke && (
        <div className="flex justify-end border-t border-gray-100 pt-3">
          <button type="button" onClick={() => onDecide("revoke")} className="px-4 py-2 border border-orange-200 text-orange-700 hover:bg-orange-50 rounded-xl text-xs font-bold cursor-pointer">Cabut lokasi</button>
        </div>
      )}
    </article>
  );
}
