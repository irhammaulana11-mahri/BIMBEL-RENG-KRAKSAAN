import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import ModalShell from "@/components/ui/ModalShell";
import Button from "@/components/ui/Button";
import { credentialText } from "@/utils/credential";

/**
 * Password sementara hanya tampil sekali, jadi jendela ini sengaja hanya bisa ditutup
 * lewat "Selesai" (tanpa Esc atau klik latar).
 */
export default function CredentialDialog({ credential, onClose }) {
  if (!credential) return null;

  return <CredentialContent key={credential.password} credential={credential} onClose={onClose} />;
}

function CredentialContent({ credential, onClose }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(credentialText(credential));
      setCopied(true);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  return (
    <ModalShell
      open
      icon={KeyRound}
      iconClass="bg-amber-50 text-amber-600"
      title="Password Sementara"
      description={credential.name}
      maxWidth="max-w-sm"
      footer={
        <>
          <Button variant="secondary" onClick={copy} className="flex-1">
            {copied ? <><Check size={14} /> Tersalin</> : <><Copy size={14} /> Salin</>}
          </Button>
          <Button onClick={onClose} className="flex-1">Selesai</Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm space-y-1 break-all">
          <p>Email: <b>{credential.email}</b></p>
          <p>Password: <b className="font-mono">{credential.password}</b></p>
        </div>
        <p className="text-[11px] text-slate-500">Password hanya tampil sekali. Salin sebelum ditutup, dan minta pemilik akun menggantinya setelah login.</p>
        {failed && <p role="alert" className="text-xs font-semibold text-rose-600">Gagal menyalin. Salin manual dari layar.</p>}
      </div>
    </ModalShell>
  );
}
