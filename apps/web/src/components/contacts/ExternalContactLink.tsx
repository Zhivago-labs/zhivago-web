"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { confirmExternalLinkAction, previewExternalLinkAction } from "@/lib/actions/external-contacts";
import type { ExternalContact, LinkPreview } from "@/lib/external-contacts";
import { Xmark } from "@/components/icons";
import styles from "@/components/dashboard/LeadControls.module.css";

/**
 * Vincular um contato de fora do site a uma conta do Zhivago, em dois passos: procurar (pelo
 * telefone/e-mail do contato ou outro informado) → a equipe vê quem é e confirma, com o imóvel. Só
 * então vira oportunidade (com o próximo passo como tarefa).
 */
export function ExternalContactLink({ contact, listings, triggerClassName }: { contact: ExternalContact; listings: { id: string; name: string }[]; triggerClassName?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  const [lookup, setLookup] = useState(contact.phone ?? contact.email ?? "");
  const [listingId, setListingId] = useState(contact.listingId ?? "");
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ leadId: string; created: boolean; customerName: string } | null>(null);
  const [pending, setPending] = useState(false);

  const open = () => {
    setPreview(null); setError(null); setDone(null);
    dialogRef.current?.showModal();
  };
  const search = async () => {
    setPending(true); setError(null); setPreview(null);
    const result = await previewExternalLinkAction(contact.id, lookup);
    setPending(false);
    if ("error" in result) setError(result.error);
    else setPreview(result);
  };
  const confirm = async () => {
    if (!preview) return;
    if (!listingId) { setError("Escolha o imóvel da oportunidade."); return; }
    setPending(true); setError(null);
    const result = await confirmExternalLinkAction(contact.id, { userId: preview.customer.id, listingId, lookup: preview.lookup });
    setPending(false);
    if ("error" in result) setError(result.error);
    else setDone(result);
  };

  return (
    <>
      <button type="button" className={triggerClassName} onClick={open}>Vincular</button>
      <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId} onClose={() => { if (done) router.refresh(); }}>
        <div className={styles.dialogForm}>
          <div className={styles.dialogHead}>
            <h2 id={titleId}>Vincular {contact.name} a uma conta</h2>
            <button type="button" className={styles.iconButton} onClick={() => dialogRef.current?.close()} aria-label="Fechar"><Xmark width={18} height={18} aria-hidden="true" /></button>
          </div>

          {done ? (
            <>
              <p className={styles.ok}>
                {done.created ? `Oportunidade criada para ${done.customerName}.` : `Entrada registrada na oportunidade que ${done.customerName} já tinha.`}
                {contact.nextStep ? " O próximo passo virou tarefa." : ""}
              </p>
              <div className={styles.row}>
                <Link className={styles.submitButton} href={`/imobiliaria/leads/${done.leadId}?back=${encodeURIComponent("/empresa/contatos?view=external")}`}>Abrir oportunidade</Link>
                <button type="button" className={styles.secondaryButton} onClick={() => dialogRef.current?.close()}>Fechar</button>
              </div>
            </>
          ) : (
            <>
              <p className={styles.hint}>
                O cliente precisa ter conta no Zhivago. Procure pelo telefone ou e-mail da conta; você vê quem é antes de confirmar.
              </p>
              <label className={styles.field}>Telefone ou e-mail da conta
                <input value={lookup} onChange={(e) => { setLookup(e.target.value); setPreview(null); }} className={styles.input} maxLength={160} autoComplete="off" />
              </label>
              {!preview && (
                <div className={styles.row}>
                  <button type="button" className={styles.submitButton} onClick={search} disabled={pending}>{pending ? "Procurando…" : "Procurar conta"}</button>
                </div>
              )}
              {preview && (
                <>
                  <div className={styles.panel} aria-live="polite">
                    <strong>Conta encontrada: {preview.customer.name}</strong>
                    <span className={styles.hint}>E-mail {preview.customer.email}{preview.customer.phone ? ` · telefone ${preview.customer.phone}` : ""}</span>
                  </div>
                  <label className={styles.field}>Imóvel da oportunidade (obrigatório)
                    <select value={listingId} onChange={(e) => setListingId(e.target.value)} className={styles.select} required>
                      <option value="" disabled>Escolha o imóvel…</option>
                      {listings.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                    </select>
                  </label>
                  <div className={styles.row}>
                    <button type="button" className={styles.submitButton} onClick={confirm} disabled={pending}>{pending ? "Vinculando…" : "Confirmar: é esta pessoa"}</button>
                    <button type="button" className={styles.secondaryButton} onClick={() => setPreview(null)}>Não é ela</button>
                  </div>
                </>
              )}
              {error && <p className={styles.error} role="alert">{error}</p>}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
