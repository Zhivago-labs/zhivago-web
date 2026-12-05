"use client";

import { useState } from "react";
import { ShieldAlert, X } from "@/components/icons";
import {
  approveListingAction,
  pendingListingAction,
  rejectListingAction,
  adminDeleteListingAction,
} from "@/lib/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmSubmitButton } from "@/components/dashboard/ConfirmSubmitButton";
import { RejectListingButton } from "@/components/admin/RejectListingButton";
import styles from "./ModerateListingModal.module.css";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  APPROVED: { label: "Publicado · disponível", color: "#22c55e" },
  PENDING: { label: "Aguardando aprovação", color: "#f59e0b" },
  REJECTED: { label: "Devolvido para ajustes", color: "#ef4444" },
  SOLD: { label: "Vendido", color: "#64748b" },
  RENTED: { label: "Alugado", color: "#64748b" },
};

export function ModerateListingTrigger({ listingId, listingName, status }: { listingId: string; listingName: string; status: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        title="Moderar anúncio"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
      >
        <ShieldAlert size={16} />
      </button>

      {open && (
        <div
          className={styles.overlay}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }}
        >
          <div className={styles.modal} onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
            <div className={styles.header}>
              <h3 className={styles.title}>Moderar anúncio</h3>
              <button type="button" className={styles.closeBtn} onClick={() => setOpen(false)} aria-label="Fechar">
                <X size={18} />
              </button>
            </div>

            <p className={styles.listingName}>{listingName}</p>

            <span
              className={styles.statusBadge}
              style={{
                background: `${(STATUS_LABEL[status] ?? { color: "#9ca3af" }).color}22`,
                color: (STATUS_LABEL[status] ?? { color: "#9ca3af" }).color,
              }}
            >
              {STATUS_LABEL[status]?.label ?? status}
            </span>

            <div className={styles.actions}>
              {status !== "APPROVED" && (
                <ActionForm action={approveListingAction}>
                  <input type="hidden" name="id" value={listingId} />
                  <button type="submit" className={styles.approveButton}>
                    Aprovar
                  </button>
                </ActionForm>
              )}

              {status !== "REJECTED" && (
                <ActionForm action={rejectListingAction}>
                  <input type="hidden" name="id" value={listingId} />
                  <input type="hidden" name="reason" value="" />
                  <RejectListingButton listingName={listingName} className={styles.rejectButton} />
                </ActionForm>
              )}

              {status !== "PENDING" && (
                <ActionForm action={pendingListingAction}>
                  <input type="hidden" name="id" value={listingId} />
                  <button type="submit" className={styles.pendingButton}>
                    Marcar pendente
                  </button>
                </ActionForm>
              )}

              <ActionForm action={adminDeleteListingAction}>
                <input type="hidden" name="id" value={listingId} />
                <input type="text" name="reason" required minLength={5} maxLength={500} placeholder="Motivo da remoção (enviado ao anunciante)" aria-label="Motivo da remoção" />
                <ConfirmSubmitButton
                  className={styles.deleteButton}
                  confirmMessage={`Arquivar "${listingName}"? Ele sai do catálogo; o histórico (reservas, conversas, propostas) é preservado.`}
                >
                  Arquivar
                </ConfirmSubmitButton>
              </ActionForm>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
