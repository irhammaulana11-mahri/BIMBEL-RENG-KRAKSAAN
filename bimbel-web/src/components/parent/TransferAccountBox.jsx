import { useState } from "react";
import { Copy, Check, Landmark } from "lucide-react";

/** Rekening bimbel tujuan transfer; tidak tampil bila belum diatur di server. */
export default function TransferAccountBox({ account }) {
  const [copied, setCopied] = useState(false);
  if (!account) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(account.number.replace(/[^0-9]/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Tanpa izin clipboard, nomornya tetap bisa diseleksi manual
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4">
      <Landmark className="w-5 h-5 text-blue-700 shrink-0" />
      <div className="flex-1 min-w-[200px]">
        <p className="text-xs font-bold text-blue-800">Transfer ke {account.bank}</p>
        <p className="text-lg font-black text-gray-950 select-all">{account.number}</p>
        {account.holder && <p className="text-xs text-gray-600">a.n. {account.holder}</p>}
      </div>
      <button type="button" onClick={copy} className="px-3 py-2 rounded-xl border border-blue-200 bg-white text-xs font-bold text-blue-700 hover:bg-blue-100 flex items-center gap-1.5 cursor-pointer">
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Tersalin" : "Salin nomor"}
      </button>
    </div>
  );
}
