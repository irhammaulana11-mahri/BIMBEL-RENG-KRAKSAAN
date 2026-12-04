import { Edit } from "lucide-react";
import ModalShell from "../../../ui/ModalShell";
import Button from "../../../ui/Button";
import TentorEditForm from "./TentorEditForm";

const FORM_ID = "tentor-edit-form";

export default function TentorModal({ tentor, onClose, onSubmit, loading, errors }) {
  if (!tentor) return null;

  return (
    <ModalShell
      open
      onClose={onClose}
      maxWidth="max-w-4xl"
      icon={Edit}
      iconClass="bg-amber-50 text-amber-600"
      title="Ubah Data Tentor"
      description={[tentor.user?.name || tentor.name, tentor.user?.email].filter(Boolean).join(" · ")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Batal</Button>
          <Button type="submit" form={FORM_ID} loading={loading}>Simpan Perubahan</Button>
        </>
      }
    >
      <TentorEditForm key={tentor.id} id={FORM_ID} tentor={tentor} errors={errors} onSubmit={onSubmit} />
    </ModalShell>
  );
}
