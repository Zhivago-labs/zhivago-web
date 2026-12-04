import Link from "next/link";
import { getAdminUsers } from "@/lib/admin-api";
import { AdminUserCard } from "./AdminUserCard";
import styles from "@/app/admin/page.module.css";

const STATUS_TABS = [
  { value: "", label: "Todas" },
  { value: "ACTIVE", label: "Ativas" },
  { value: "SUSPENDED", label: "Suspensas" },
  { value: "BANNED", label: "Banidas" },
];

const ROLE_TABS = [
  { value: "", label: "Todos os papéis" },
  { value: "ADMIN", label: "Administradores" },
  { value: "USER", label: "Usuários" },
];

function href(params: { status: string; role: string; search: string; page?: number }): string {
  const q = new URLSearchParams({ view: "users" });
  if (params.status) q.set("status", params.status);
  if (params.role) q.set("role", params.role);
  if (params.search) q.set("q", params.search);
  if (params.page && params.page > 1) q.set("page", String(params.page));
  return `/admin?${q}`;
}

export async function UsersView({
  token,
  selfId,
  status,
  role,
  search,
  page,
}: {
  token: string;
  selfId: string;
  status: string;
  role: string;
  search: string;
  page: number;
}) {
  const { users, total, totalPages } = await getAdminUsers(token, { status, role, search, page });
  const base = { status, role, search };

  return (
    <>
      <form method="GET" className={styles.filters}>
        <input type="hidden" name="view" value="users" />
        {status && <input type="hidden" name="status" value={status} />}
        {role && <input type="hidden" name="role" value={role} />}
        <input
          type="search"
          name="q"
          defaultValue={search}
          placeholder="Buscar por nome ou e-mail…"
          className={styles.filterTab}
        />
      </form>

      <div className={styles.filters}>
        {STATUS_TABS.map((tab) => (
          <Link
            key={tab.value || "all"}
            href={href({ ...base, status: tab.value })}
            className={`${styles.filterTab} ${status === tab.value ? styles.filterTabActive : ""}`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <div className={styles.filters}>
        {ROLE_TABS.map((tab) => (
          <Link
            key={tab.value || "all"}
            href={href({ ...base, role: tab.value })}
            className={`${styles.filterTab} ${role === tab.value ? styles.filterTabActive : ""}`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {users.length === 0 ? (
        <p className={styles.empty}>Nenhum usuário encontrado para este filtro.</p>
      ) : (
        <>
          <p className={styles.empty}>
            {total} {total === 1 ? "conta encontrada" : "contas encontradas"}
          </p>
          <div className={styles.listingsGrid}>
            {users.map((user) => (
              <AdminUserCard key={user.id} user={user} isSelf={user.id === selfId} />
            ))}
          </div>
        </>
      )}

      {totalPages > 1 && (
        <div className={styles.pagination}>
          {page <= 1 ? (
            <span className={`${styles.pageLink} ${styles.pageLinkDisabled}`}>← Anterior</span>
          ) : (
            <Link href={href({ ...base, page: page - 1 })} className={styles.pageLink}>
              ← Anterior
            </Link>
          )}
          <span className={styles.pageInfo}>
            Página {page} de {totalPages}
          </span>
          {page >= totalPages ? (
            <span className={`${styles.pageLink} ${styles.pageLinkDisabled}`}>Próxima →</span>
          ) : (
            <Link href={href({ ...base, page: page + 1 })} className={styles.pageLink}>
              Próxima →
            </Link>
          )}
        </div>
      )}
    </>
  );
}
