"use client";

import Link from "next/link";
import { useActionState, useRef, useState, type FormEvent } from "react";
import { Bell, Send, X } from "@/components/icons";
import { broadcastNotificationAction, type BroadcastState } from "@/lib/actions/admin";
import styles from "@/app/admin/page.module.css";

const targetLabels = { ACTIVE: "Contas ativas", ALL: "Todas as contas" } as const;

export function BroadcastForm() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState<keyof typeof targetLabels>("ACTIVE");
  const [completed, setCompleted] = useState<{ recipientCount: number; failedCount: number }>();
  const [showError, setShowError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, send, pending] = useActionState(async (previous: BroadcastState, data: FormData) => {
    setShowError(true);
    try {
      const result = await broadcastNotificationAction(previous, data);
      if (result && "recipientCount" in result) {
        setCompleted(result);
        setTitle("");
        setMessage("");
        setTarget("ACTIVE");
        dialog.current?.close();
      }
      return result;
    } catch {
      return { error: "Não foi possível confirmar o resultado do envio. Consulte a auditoria antes de reenviar." };
    }
  }, undefined);

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !message.trim() || pending) return;
    setCompleted(undefined);
    setShowError(false);
    dialog.current?.showModal();
  }

  return (
    <div className={styles.commsGrid}>
      <section className={styles.panel}>
        <div className={styles.panelHeader}><h2>Novo comunicado</h2></div>
        <form className={styles.commsForm} onSubmit={review}>
          <label className={styles.field}>
            <span>Título <small>{title.length}/80</small></span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required />
          </label>
          <label className={styles.field}>
            <span>Mensagem <small>{message.length}/500</small></span>
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={500} rows={6} required />
          </label>
          <fieldset className={styles.audience}>
            <legend>Destinatários</legend>
            {Object.entries(targetLabels).map(([value, label]) => (
              <label key={value}><input type="radio" name="audience" value={value} checked={target === value}
                onChange={() => setTarget(value === "ALL" ? "ALL" : "ACTIVE")} /> {label}</label>
            ))}
          </fieldset>
          {completed && (
            <p role="status" className={completed.failedCount ? styles.formError : styles.formSuccess}>
              Contas selecionadas: {completed.recipientCount}. Notificações processadas: {completed.recipientCount - completed.failedCount}.
              {completed.failedCount > 0 && ` Falhas no processamento: ${completed.failedCount}.`}
            </p>
          )}
          <div className={styles.actions}>
            <button className={styles.primaryButton} type="submit" disabled={!title.trim() || !message.trim() || pending}>
              <Send size={17} /> Revisar envio
            </button>
            <Link href="/admin?view=logs&target=BROADCAST" className={styles.textLink}>Ver envios na auditoria</Link>
          </div>
        </form>
      </section>
      <section className={styles.panel} aria-label="Prévia da notificação">
        <div className={styles.panelHeader}><h2>Prévia da notificação</h2></div>
        <div className={styles.previewArea}>
          <div className={styles.notification}>
            <span className={styles.tileIcon} data-tone="accent"><Bell size={20} /></span>
            <div><strong>{title.trim() || "Título da notificação"}</strong><p>{message.trim() || "A mensagem aparecerá aqui."}</p></div>
          </div>
          <p>Público selecionado: <strong>{targetLabels[target]}</strong></p>
        </div>
      </section>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="broadcast-confirmation"
        onCancel={(event) => { if (pending) event.preventDefault(); }}>
        <form action={send}>
          <header className={styles.dialogHeader}>
            <div><h2 id="broadcast-confirmation">Confirmar envio</h2><p>Público selecionado: {targetLabels[target]}.</p></div>
            <button className={styles.iconButton} type="button" aria-label="Fechar diálogo"
              onClick={() => dialog.current?.close()} disabled={pending}><X size={20} /></button>
          </header>
          <input type="hidden" name="title" value={title} />
          <input type="hidden" name="message" value={message} />
          <input type="hidden" name="targetStatus" value={target} />
          <div className={styles.preLine}><strong>{title}</strong><p>{message}</p></div>
          {showError && state && "error" in state && <p role="alert" className={styles.formError}>{state.error}</p>}
          <footer className={styles.dialogActions}>
            <button className={styles.secondaryButton} type="button" disabled={pending}
              onClick={() => dialog.current?.close()}>Voltar</button>
            <button className={styles.primaryButton} type="submit" disabled={pending}>
              {pending ? "Enviando…" : "Enviar comunicado"}
            </button>
          </footer>
        </form>
      </dialog>
    </div>
  );
}
