"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { X } from "@/components/icons";
import type { AdminActionState } from "@/lib/actions/admin";
import styles from "@/app/admin/page.module.css";

type Props = {
  action: (state: AdminActionState, data: FormData) => Promise<AdminActionState>;
  fields: Record<string, string>;
  label: string;
  description: string;
  confirmLabel?: string;
  reason?: boolean;
  danger?: boolean;
  primary?: boolean;
};

export function AdminActionButton(props: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { label, primary } = props;
  return (
    <>
      <button ref={trigger} className={primary ? styles.primaryButton : styles.secondaryButton} type="button"
        onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && <ActionDialog {...props} onClose={() => {
        setOpen(false);
        trigger.current?.focus();
      }} />}
    </>
  );
}

function ActionDialog({ action, fields, label, description, confirmLabel, reason, danger, onClose }: Props & {
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const detail = useId();
  const [state, formAction, pending] = useActionState(async (previous: AdminActionState, data: FormData) => {
    if (reason && String(data.get("reason") ?? "").trim().length < 5) {
      return { error: "Informe uma justificativa com pelo menos 5 caracteres." };
    }
    try {
      const result = await action(previous, data);
      if (!result?.error) ref.current?.close();
      return result;
    } catch {
      return { error: "Não foi possível confirmar o resultado. Consulte a auditoria antes de repetir a ação." };
    }
  }, undefined);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={heading} aria-describedby={detail}
      onClose={onClose} onCancel={(event) => { if (pending) event.preventDefault(); }}>
      <form action={formAction}>
        <header className={styles.dialogHeader}>
          <div><h2 id={heading}>{label}</h2><p id={detail}>{description}</p></div>
          <button type="button" className={styles.iconButton} aria-label="Fechar diálogo" disabled={pending}
            onClick={() => ref.current?.close()}><X size={20} /></button>
        </header>
        {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
        {reason && <label className={styles.field}>Justificativa
          <textarea name="reason" rows={4} minLength={5} required readOnly={pending}
            placeholder="Explique o motivo da decisão." />
        </label>}
        {state?.error && <p role="alert" className={styles.formError}>{state.error}</p>}
        <footer className={styles.dialogActions}>
          <button type="button" className={styles.secondaryButton} disabled={pending} onClick={() => ref.current?.close()}>
            Voltar
          </button>
          <button type="submit" disabled={pending} className={danger ? styles.dangerButton : styles.primaryButton}>
            {pending ? "Processando…" : (confirmLabel ?? "Confirmar")}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
