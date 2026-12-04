import { getAdminAgencies, getAdminOrganizations, getAdminUsers, type AdminUser } from "@/lib/admin-api";
import {
  unverifyAgencyAction, unverifyOrganizationAction, updateUserRoleAction, updateUserStatusAction,
  verifyAgencyAction, verifyOrganizationAction,
} from "@/lib/actions/admin";
import { AdminActionButton } from "./AdminActionButton";
import { Badge, date, Filters, Identity, Pagination, Records, SearchForm } from "./AdminUI";
import styles from "@/app/admin/page.module.css";

export const userStatuses = [
  { value: "", label: "Todas" },
  { value: "ACTIVE", label: "Ativas" },
  { value: "SUSPENDED", label: "Suspensas" },
  { value: "BANNED", label: "Banidas" },
];

const roles = [
  { value: "", label: "Todos os perfis" },
  { value: "ADMIN", label: "Administradores" },
  { value: "USER", label: "Usuários" },
];

const accountTypes = [
  { value: "users", label: "Corretores independentes" },
  { value: "organizations", label: "Organizações" },
];

const verifications = [
  { value: "false", label: "Pendentes" },
  { value: "true", label: "Verificadas" },
  { value: "ALL", label: "Todas" },
];

function UserActions({ user, self }: { user: AdminUser; self: boolean }) {
  if (self) return <span className={styles.muted}>Sua conta</span>;
  const { id, name, status, role } = user;
  const admin = role === "ADMIN";
  return (
    <div className={styles.actions}>
      {status !== "ACTIVE" && <AdminActionButton action={updateUserStatusAction} fields={{ id, status: "ACTIVE" }}
        label="Reativar" description={`Restaurar o acesso de “${name}” à plataforma?`} />}
      {!admin && status !== "SUSPENDED" && <AdminActionButton action={updateUserStatusAction} danger fields={{ id, status: "SUSPENDED" }}
        label="Suspender" description={`“${name}” perderá acesso até que a conta seja reativada.`} />}
      {!admin && status !== "BANNED" && <AdminActionButton action={updateUserStatusAction} danger fields={{ id, status: "BANNED" }}
        label="Banir" description={`Bloquear o acesso de “${name}” à plataforma?`} />}
      {status === "ACTIVE" && <AdminActionButton action={updateUserRoleAction} danger={admin}
        fields={{ id, role: admin ? "USER" : "ADMIN" }} label={admin ? "Remover acesso admin" : "Conceder acesso admin"}
        description={admin ? `Remover as permissões administrativas de “${name}”?` : `“${name}” terá acesso a todas as áreas e funções administrativas.`} />}
    </div>
  );
}

const userState = {
  ACTIVE: { tone: "positive", label: "Ativa" },
  SUSPENDED: { tone: "warning", label: "Suspensa" },
  BANNED: { tone: "danger", label: "Banida" },
} as const;

export async function UsersView({ token, selfId, status, role, search, page }: {
  token: string; selfId: string; status: string; role: string; search: string; page: number;
}) {
  const { users, total, totalPages } = await getAdminUsers(token, { status, role, search, page });
  const query = { status, role, q: search };
  const rows = users.map((user) => {
    const state = userState[user.status];
    return {
      id: user.id, cells: [
        <Identity key="conta" name={user.name} detail={user.email} avatar />,
        <Identity key="perfil" name={user.role === "ADMIN" ? "Administrador" : user.accountType === "AGENCY" ? "Imobiliária / corretor" : "Usuário"} detail={user.companyName ?? user.phone} />,
        <Badge key="status" tone={state?.tone}>{state?.label ?? user.status}</Badge>,
        date.format(new Date(user.createdAt)),
        <UserActions key="acoes" user={user} self={user.id === selfId} />,
      ],
    };
  });
  return (
    <div className={styles.stack}>
      <div className={styles.toolbar}>
        <SearchForm view="users" query={{ status, role }} search={search} placeholder="Nome ou e-mail do usuário" />
        <div className={styles.filterRow}>
          <Filters view="users" query={query} label="Status da conta" param="status" options={userStatuses} current={status} />
          <Filters view="users" query={query} label="Perfil da conta" param="role" options={roles} current={role} />
        </div>
      </div>
      <Records title="Contas cadastradas" total={total} columns={["Conta", "Perfil", "Status", "Cadastro", "Ações"]}
        rows={rows} empty="Nenhum usuário encontrado"
        footer={<Pagination view="users" query={query} page={page} totalPages={totalPages} />} />
    </div>
  );
}

function Verification({ id, name, verified, organization }: { id: string; name: string; verified: boolean; organization?: boolean }) {
  const action = organization
    ? (verified ? unverifyOrganizationAction : verifyOrganizationAction)
    : (verified ? unverifyAgencyAction : verifyAgencyAction);
  return <AdminActionButton action={action} fields={{ id }} danger={verified} label={verified ? "Remover verificação" : "Verificar"}
    description={verified ? `Remover o selo de verificação de “${name}”?` : `Confirmar os dados e conceder o selo de verificação a “${name}”?`} />;
}

function VerificationBadge({ verified }: { verified: boolean }) {
  return <Badge tone={verified ? "positive" : "warning"}>{verified ? "Verificada" : "Pendente"}</Badge>;
}

export async function AgenciesView({ token, type, verified, search, page }: {
  token: string; type: "organizations" | "users"; verified: "true" | "false" | "ALL"; search: string; page: number;
}) {
  const query = { type, verified, q: search };
  const isOrganization = type === "organizations";
  const records = isOrganization
    ? await getAdminOrganizations(token, verified, page, search).then(({ organizations, ...rest }) => ({
      ...rest, rows: organizations.map((org) => {
        const owner = org.members[0]?.user;
        return { id: org.id, cells: [
          <Identity key="conta" name={org.name} detail={owner?.name} avatar />,
          <Identity key="contato" name={owner?.email ?? "—"} detail={owner?.phone} />,
          org.document,
          <VerificationBadge key="situacao" verified={org.verified} />,
          <Verification key="acoes" id={org.id} name={org.name} verified={org.verified} organization />,
        ] };
      }),
    }))
    : await getAdminAgencies(token, verified, page, search).then(({ users, ...rest }) => ({
      ...rest, rows: users.map((user) => ({ id: user.id, cells: [
        <Identity key="conta" name={user.companyName || user.name} detail={user.companyName ? user.name : undefined} avatar />,
        <Identity key="contato" name={user.email} detail={user.phone} />,
        <Identity key="documento" name={user.document ?? "—"} detail={user.creci ? `CRECI ${user.creci}` : undefined} />,
        <VerificationBadge key="situacao" verified={user.verified} />,
        <Verification key="acoes" id={user.id} name={user.companyName || user.name} verified={user.verified} />,
      ] })),
    }));
  const title = isOrganization ? "Organizações" : "Corretores independentes";

  return (
    <div className={styles.stack}>
      <div className={styles.toolbar}>
        <Filters view="agencies" query={{ verified }} label="Tipo de conta" param="type" current={type} options={accountTypes} />
        <SearchForm view="agencies" query={{ type, verified }} search={search}
          placeholder={isOrganization ? "Nome ou CNPJ da organização" : "Nome ou e-mail do corretor"} />
        <Filters view="agencies" query={query} label="Situação da verificação" param="verified" current={verified} options={verifications} />
      </div>
      <Records title={title} total={records.total} columns={["Conta", "Contato", "Documento", "Verificação", "Ações"]}
        rows={records.rows} empty={isOrganization ? "Nenhuma organização encontrada" : "Nenhum corretor encontrado"}
        footer={<Pagination view="agencies" query={query} page={page} totalPages={records.totalPages} />} />
    </div>
  );
}
