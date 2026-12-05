"use client";

import { useCallback, useId, useRef, useState } from "react";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { CalendarRange, X } from "@/components/icons";
import { BookingRequestForm, type BookingTerms } from "./BookingRequestForm";
import styles from "./MobileRentTrigger.module.css";

export function MobileRentTrigger({ terms }: { terms: BookingTerms }) {
  const [open, setOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = useCallback(() => setOpen(false), []);
  // Diálogo de verdade: foco entra e fica no painel, Escape fecha, foco volta para "Escolher datas".
  useDialogFocus(sheetRef, open, close);

  return (
    <>
      <button type="button" className={styles.trigger} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}>
        <CalendarRange size={18} />
        Escolher datas
      </button>

      {open && (
        <div className={styles.overlay} onClick={close}>
          <div ref={sheetRef} className={styles.sheet} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
            <div className={styles.header}>
              <h3 id={titleId} className={styles.title}>Solicitar estadia</h3>
              <button type="button" className={styles.closeBtn} onClick={close} title="Fechar" aria-label="Fechar">
                <X size={18} />
              </button>
            </div>
            <div className={styles.content}>
              <BookingRequestForm terms={terms} onChatOpened={close} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
