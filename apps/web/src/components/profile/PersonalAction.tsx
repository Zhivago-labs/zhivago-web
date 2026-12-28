"use client";

import { useCallback, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useChatSocket } from "@/components/chat/ChatSocketProvider";
import { useDialogFocus } from "@/lib/useDialogFocus";
import styles from "./Profile.module.css";

/**
 * Conversar, propor e reservar são ações da pessoa. No perfil da imobiliária, `ensurePersonal()`
 * devolve false e mostra o aviso; trocar de perfil mantém a página e o que foi preenchido, e nada é
 * enviado: a pessoa confirma tocando de novo no botão.
 */
export function usePersonalAction() {
  const { profile, membership, switchProfile } = useChatSocket();
  const [open, setOpen] = useState(false);
  const [switched, setSwitched] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDialogFocus(dialogRef, open, close);

  const ensurePersonal = () => {
    if (profile === "personal") return true;
    setOpen(true);
    return false;
  };

  const notice = <>
    {switched && profile === "personal" && <p className={styles.switched} role="status">Você está no perfil pessoal. Nada foi enviado: toque de novo no botão para continuar.</p>}
    {open && createPortal(
      <div className={styles.overlay} onClick={close}>
        <div ref={dialogRef} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
          <h2 id={titleId}>Esta ação é do seu perfil pessoal</h2>
          <p>Você está usando o Zhivago por {membership?.name ?? "sua imobiliária"}. Conversas, propostas e reservas como cliente são feitas em seu nome e não aparecem para a sua equipe.</p>
          <p>Ao alternar, você continua neste imóvel e nada é enviado sozinho.</p>
          <div className={styles.dialogActions}>
            <button type="button" className={styles.primary} onClick={() => { switchProfile("personal"); setSwitched(true); close(); }}>Alternar para perfil pessoal</button>
            <button type="button" className={styles.secondary} onClick={close}>Agora não</button>
          </div>
        </div>
      </div>, document.body)}
  </>;

  return { ensurePersonal, notice, profile };
}
