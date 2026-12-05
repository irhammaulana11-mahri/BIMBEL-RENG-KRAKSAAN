import { AlertTriangle, ShieldCheck, Wallet } from "lucide-react";
import { formatRupiah } from "@/utils/format";

const TONES = {
  amber: "border-amber-200 bg-amber-50 text-amber-900",
  rose: "border-rose-200 bg-rose-50 text-rose-900",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-900",
  plain: "border-slate-200 bg-white text-slate-900",
};

function Card({ icon: Icon, label, value, desc, tone, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick}
      className={`rounded-2xl border p-4 text-left ${TONES[tone]} ${onClick ? "cursor-pointer hover:shadow-md transition-shadow" : ""}`}>
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-600"><Icon className="w-4 h-4" /> {label}</p>
      <p className="mt-1 text-2xl font-black">{value}</p>
      <p className="text-xs font-medium text-slate-600">{desc}</p>
    </Tag>
  );
}

/** Pekerjaan yang menunggu Admin, tidak tergantung saringan periode. */
export default function FinanceSummary({ data, onVerify, onOverdue }) {
  if (!data) return null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <Card icon={ShieldCheck} label="Perlu diverifikasi" value={data.pending_count}
        desc={data.pending_count ? `Bukti bayar ${formatRupiah(data.pending_amount)}` : "Semua bukti sudah diperiksa"}
        tone={data.pending_count ? "amber" : "plain"} onClick={onVerify} />
      <Card icon={AlertTriangle} label="Tunggakan" value={formatRupiah(data.overdue_amount)}
        desc={`${data.overdue_count} tagihan lewat jatuh tempo`}
        tone={data.overdue_count ? "rose" : "plain"} onClick={onOverdue} />
      <Card icon={Wallet} label="Terkumpul" value={formatRupiah(data.collected)} desc={`Diterima selama ${data.period_label}`} tone="emerald" />
    </div>
  );
}
