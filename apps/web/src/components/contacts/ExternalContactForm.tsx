"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { saveExternalContactAction } from "@/lib/actions/external-contacts";
import { EXTERNAL_CHANNELS, toBrasiliaLocalInput, type ExternalContact } from "@/lib/external-contacts";
import { Xmark } from "@/components/icons";
import styles from "@/components/dashboard/LeadControls.module.css";

type Option = { id: string; name: string };

/**
 * Registrar ou editar um contato de fora do site. Só nome e um meio de contato são obrigatórios —
 * sem conta do cliente e sem imóvel (o imóvel pode ser identificado depois).
 */
export function ExternalContactForm({
  contact,
  listings,
  responsibles,
  trigger,
  triggerClassName,
}: {
  contact?: ExternalContact;
  listings: Option[];
  /** Vazio = quem registra fica responsável (corretor); a gestão escolhe. */
  responsibles: { memberId: string; name: string }[];
  trigger: React.ReactNode;
  triggerClassName?: string;
}) {
  const [state, formAction, pending] = useActionState(saveExternalContactAction, undefined);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleId = useId();
  const editing = !!contact;
  useEffect(() => {
    if (!state?.ok) return;
    if (editing) dialogRef.current?.close();
    else formRef.current?.reset();
  }, [state, editing]);

  return (
    <>
      <button type="button" className={triggerClassName} onClick={() => dialogRef.current?.showModal()} aria-label={editing ? `Editar ${contact.name}` : undefined}>
        {trigger}
      </button>
      <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId}>
        <form ref={formRef} action={formAction} className={styles.dialogForm}>
          <div className={styles.dialogHead}>
            <h2 id={titleId}>{editing ? "Editar contato" : "Novo contato de fora do site"}</h2>
            <button type="button" className={styles.iconButton} onClick={() => dialogRef.current?.close()} aria-label="Fechar"><Xmark width={18} height={18} aria-hidden="true" /></button>
          </div>
          {!editing && (
            <p className={styles.hint}>
              Para quem chegou por telefone, WhatsApp, plantão ou indicação. Não precisa de conta no Zhivago nem de imóvel
              definido: quando o cliente tiver conta, use <strong>Vincular</strong> para virar oportunidade.
            </p>
          )}
          {editing && <input type="hidden" name="id" value={contact.id} />}
          <label className={styles.field}>Nome (obrigatório)
            <input name="name" required minLength={2} maxLength={120} defaultValue={contact?.name} className={styles.input} autoComplete="off" />
          </label>
          <label className={styles.field}>Telefone / WhatsApp
            <input name="phone" type="tel" inputMode="tel" maxLength={30} defaultValue={contact?.phone ?? ""} className={styles.input} placeholder="(31) 99999-0000" autoComplete="off" />
          </label>
          <label className={styles.field}>E-mail
            <input name="email" type="email" maxLength={160} defaultValue={contact?.email ?? ""} className={styles.input} autoComplete="off" />
          </label>
          <p className={styles.hint}>Informe pelo menos o telefone ou o e-mail.</p>
          <label className={styles.field}>Canal de entrada
            <select name="channel" defaultValue={contact?.channel ?? "PHONE"} className={styles.select}>
              {EXTERNAL_CHANNELS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
          <label className={styles.field}>O que procura
            <input name="interest" maxLength={500} defaultValue={contact?.interest ?? ""} className={styles.input} placeholder="Ex.: 2 quartos no Centro até R$ 400 mil" />
          </label>
          <label className={styles.field}>Imóvel (se já souber)
            <select name="listingId" defaultValue={contact?.listingId ?? ""} className={styles.select}>
              <option value="">Ainda não definido</option>
              {listings.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
          <label className={styles.field}>Próximo passo
            <input name="nextStep" maxLength={200} defaultValue={contact?.nextStep ?? ""} className={styles.input} placeholder="Ex.: Ligar com 3 opções" />
          </label>
          <label className={styles.field}>Quando (horário de Brasília)
            <input name="nextStepAt" type="datetime-local" defaultValue={toBrasiliaLocalInput(contact?.nextStepAt ?? null)} className={styles.input} />
          </label>
          {responsibles.length > 0 && (
            <label className={styles.field}>Responsável
              <select name="responsibleId" defaultValue={contact?.responsibleId ?? ""} className={styles.select}>
                {!editing && <option value="">Eu mesmo</option>}
                {responsibles.map((r) => <option key={r.memberId} value={r.memberId}>{r.name}</option>)}
              </select>
            </label>
          )}
          <label className={styles.field}>Observação
            <textarea name="note" maxLength={1000} defaultValue={contact?.note ?? ""} className={styles.textarea} />
          </label>
          <span aria-live="polite">
            {state?.error && <span className={styles.error}>{state.error}</span>}
            {state?.ok && !editing && <span className={styles.ok}>{state.ok}</span>}
          </span>
          <div className={styles.row}>
            <button type="submit" className={styles.submitButton} disabled={pending}>{pending ? "Salvando…" : editing ? "Salvar" : "Registrar"}</button>
            <button type="button" className={styles.secondaryButton} onClick={() => dialogRef.current?.close()}>{state?.ok && !editing ? "Fechar" : "Cancelar"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
