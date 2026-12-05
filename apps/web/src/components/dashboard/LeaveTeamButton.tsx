"use client";

import { useActionState } from "react";
import { UserMinus } from "@/components/icons";
import { leaveOrganizationAction } from "@/lib/actions/organizations";
import styles from "./TeamSection.module.css";

/** Quem não é o proprietário pode sair da equipe (por exemplo, para entrar em outra imobiliária). */
export function LeaveTeamButton({ organizationName }: { organizationName: string }) {
  const [state, formAction, pending] = useActionState(leaveOrganizationAction, undefined);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        const ok = window.confirm(
          `Sair da equipe ${organizationName}?\n\n` +
          "Seus imóveis, clientes em andamento e tarefas passam para a equipe, e você deixa de ver as conversas e os dados da imobiliária. " +
          "Sua conta continua sua e você poderá entrar em outra imobiliária depois."
        );
        if (!ok) event.preventDefault();
      }}
    >
      <button type="submit" disabled={pending} className={styles.removeMemberButton} title="Sair da equipe">
        <UserMinus size={14} />
        {pending ? "Saindo…" : "Sair da equipe"}
      </button>
      {state?.error && <p className={styles.removeMemberError}>{state.error}</p>}
    </form>
  );
}
