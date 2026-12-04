import type { AdminUser } from "@/lib/admin-api";
import { updateUserStatusAction, updateUserRoleAction } from "@/lib/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmSubmitButton } from "@/components/dashboard/ConfirmSubmitButton";
import styles from "./AgencyAccountCard.module.css";

const STATUS: Record<AdminUser["status"], { label: string; color: string }> = {
  ACTIVE: { label: "Ativa", color: "#22c55e" },
  SUSPENDED: { label: "Suspensa", color: "#f59e0b" },
  BANNED: { label: "Banida", color: "#ef4444" },
};

const ACCOUNT_TYPE: Record<string, string> = {
  INDIVIDUAL: "Pessoa física",
  AGENCY: "Imobiliária / corretor",
};

export function AdminUserCard({ user, isSelf }: { user: AdminUser; isSelf: boolean }) {
  const status = STATUS[user.status] ?? { label: user.status, color: "#9ca3af" };
  const isAdmin = user.role === "ADMIN";

  return (
    <div className={styles.card}>
      <span className={styles.statusBadge} style={{ background: `${status.color}22`, color: status.color }}>
        <span className={styles.statusDot} style={{ background: status.color }} />
        {status.label}
        {isAdmin && " · Admin"}
      </span>

      <div className={styles.body}>
        <p className={styles.name}>
          {user.name}
          {isSelf && " (você)"}
        </p>
        {user.companyName && <p className={styles.responsible}>{user.companyName}</p>}
        <p className={styles.detail}>{user.email}</p>
        {user.phone && <p className={styles.detail}>{user.phone}</p>}
        <p className={styles.detail}>
          {ACCOUNT_TYPE[user.accountType] ?? user.accountType} · desde{" "}
          {new Date(user.createdAt).toLocaleDateString("pt-BR")}
        </p>

        {isSelf ? (
          <p className={styles.detail}>Você não pode alterar a própria conta por aqui.</p>
        ) : (
          <div className={styles.actions}>
            {user.status !== "ACTIVE" && (
              <ActionForm action={updateUserStatusAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="status" value="ACTIVE" />
                <button type="submit" className={styles.verifyButton}>
                  Reativar
                </button>
              </ActionForm>
            )}

            {!isAdmin && user.status !== "SUSPENDED" && (
              <ActionForm action={updateUserStatusAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="status" value="SUSPENDED" />
                <ConfirmSubmitButton
                  className={styles.unverifyButton}
                  confirmMessage={`Suspender a conta de ${user.name}? A pessoa será desconectada e não conseguirá entrar até ser reativada.`}
                >
                  Suspender
                </ConfirmSubmitButton>
              </ActionForm>
            )}

            {!isAdmin && user.status !== "BANNED" && (
              <ActionForm action={updateUserStatusAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="status" value="BANNED" />
                <ConfirmSubmitButton
                  className={styles.unverifyButton}
                  confirmMessage={`Banir a conta de ${user.name}? A pessoa será desconectada e bloqueada.`}
                >
                  Banir
                </ConfirmSubmitButton>
              </ActionForm>
            )}

            {user.status === "ACTIVE" && (
              <ActionForm action={updateUserRoleAction}>
                <input type="hidden" name="id" value={user.id} />
                <input type="hidden" name="role" value={isAdmin ? "USER" : "ADMIN"} />
                <ConfirmSubmitButton
                  className={isAdmin ? styles.unverifyButton : styles.verifyButton}
                  confirmMessage={
                    isAdmin
                      ? `Remover o acesso de administrador de ${user.name}?`
                      : `Tornar ${user.name} administrador(a)? A pessoa terá acesso total a este painel.`
                  }
                >
                  {isAdmin ? "Remover admin" : "Tornar admin"}
                </ConfirmSubmitButton>
              </ActionForm>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
