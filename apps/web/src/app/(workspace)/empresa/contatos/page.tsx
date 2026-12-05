import { redirect } from "next/navigation";
import { requireWorkspace, workspaceFetch } from "@/lib/workspace";
import type { UnassignedQueue, WorkspaceContacts } from "@/lib/workspace-types";
import { getOrganizationBuildings, getOrganizationListings, getMyAssignedListings } from "@/lib/organizations-api";
import { getLeadAssignees, SOURCE_LABELS } from "@/lib/leads-api";
import { ContactsView } from "@/components/contacts/ContactsView";
import { UnassignedQueueView } from "@/components/contacts/UnassignedQueueView";
import { RegisterLeadForm } from "@/components/dashboard/RegisterLeadForm";
import { ExternalContactsView } from "@/components/contacts/ExternalContactsView";
import type { ExternalContactsPage, ExternalStatus } from "@/lib/external-contacts";
import contactStyles from "@/components/contacts/Contacts.module.css";

export const metadata = { title: "Contatos da imobiliária" };

const BROAD = ["OWNER", "ADMIN", "MANAGER", "ASSISTANT"];
const MANAGE = ["OWNER", "ADMIN", "MANAGER"];
/** Quem vê a aba "Sem responsável": gestão, assistente e quem pode receber leads. */
const QUEUE_ROLES = ["OWNER", "ADMIN", "MANAGER", "ASSISTANT", "BROKER"];
const STAGES = ["ALL", "NEW", "OPEN", "ACTIVE", "CLOSED", "WON", "LOST"];
const SORTS = ["activity", "name", "created", "nextAction", "waiting"];
const PASSTHROUGH = ["search", "status", "source", "operationType", "brokerId", "unassigned", "buildingId", "listingId", "lostReason"] as const;
type Params = Partial<Record<string, string>>;

// Datas do filtro chegam como AAAA-MM-DD (dia em Brasília) → ISO com fuso explícito.
const dayStart = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00-03:00`).toISOString() : undefined);
const dayEnd = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T23:59:59.999-03:00`).toISOString() : undefined);

/**
 * Contatos: três abas — Pessoas (uma linha por pessoa), Oportunidades (pessoa × imóvel) e Sem
 * responsável (fila de trabalho: pegar, atribuir, rodízio). O recorte vive na URL; links antigos
 * (`view`, `stage`, `sort`, filtros, `page`, e a antiga visão `stage=ACTIVE&unassigned=true`)
 * continuam valendo. A prévia lateral (`pessoa`, `oportunidade`) é tratada no cliente.
 */
export default async function Contacts({ searchParams }: { searchParams: Promise<Params> }) {
  const { token, membership, user } = await requireWorkspace("/empresa/contatos");
  const params = await searchParams;
  const broad = BROAD.includes(membership.role);
  const isManager = MANAGE.includes(membership.role);
  const seesQueue = QUEUE_ROLES.includes(membership.role);

  // Antiga visão "Oportunidades › Sem responsável" → aba própria.
  if (seesQueue && params.view === "opportunities" && params.stage === "ACTIVE" && params.unassigned === "true" && !params.status && !params.brokerId) {
    redirect("/empresa/contatos?view=unassigned");
  }

  const queueQuery = new URLSearchParams();
  if (params.view === "unassigned") {
    queueQuery.set("page", String(Math.max(1, Math.floor(Number(params.page) || 1))));
    if (params.source && params.source in SOURCE_LABELS) queueQuery.set("source", params.source);
    if (params.search) queueQuery.set("search", params.search.slice(0, 120));
  }
  const queuePromise = seesQueue
    ? workspaceFetch<UnassignedQueue>(token, `/leads/queue?${queueQuery}`).catch(() => null)
    : Promise.resolve(null);

  const listingsPromise = (broad ? getOrganizationListings(token) : getMyAssignedListings(token)).catch(() => []);
  const register = (listings: { id: string; name: string }[]) =>
    <RegisterLeadForm listings={listings} canChooseSelf={broad} buttonClassName={contactStyles.primaryBtn} />;

  // Fora do site: quem chegou por telefone/WhatsApp/plantão sem conta nem imóvel definido.
  if (params.view === "external") {
    const status: ExternalStatus = params.status === "LINKED" || params.status === "ARCHIVED" ? params.status : "OPEN";
    const search = params.search?.slice(0, 120) ?? "";
    const externalQuery = new URLSearchParams({ status, page: String(Math.max(1, Math.floor(Number(params.page) || 1))) });
    if (search) externalQuery.set("search", search);
    const [external, totals, queue, listings, assignees] = await Promise.all([
      workspaceFetch<ExternalContactsPage>(token, `/external-contacts?${externalQuery}`).catch(() => null),
      workspaceFetch<WorkspaceContacts>(token, "/organizations/contacts?view=people&page=1&stage=ALL&sort=activity").catch(() => null),
      queuePromise,
      listingsPromise,
      isManager ? getLeadAssignees(token).catch(() => []) : Promise.resolve([]),
    ]);
    return (
      <ExternalContactsView
        data={external}
        status={status}
        search={search}
        counts={{ people: totals?.peopleTotal, opportunities: totals?.opportunityTotal, unassigned: seesQueue ? queue?.summary?.total : undefined }}
        showUnassigned={seesQueue}
        listings={listings.map((l) => ({ id: l.id, name: l.name }))}
        responsibles={assignees.map((a) => ({ memberId: a.memberId, name: a.name }))}
      />
    );
  }

  if (seesQueue && params.view === "unassigned") {
    const [queue, assignees, totals, listings] = await Promise.all([
      queuePromise,
      isManager ? getLeadAssignees(token).catch(() => []) : Promise.resolve([]),
      workspaceFetch<WorkspaceContacts>(token, "/organizations/contacts?view=people&page=1&stage=ALL&sort=activity").catch(() => null),
      listingsPromise,
    ]);
    return (
      <UnassignedQueueView
        queue={queue}
        assignees={assignees.map((a) => ({ memberId: a.memberId, name: a.name, eligible: a.eligible, ineligibleReason: a.ineligibleReason, openLeads: a.openLeads }))}
        counts={{ people: totals?.peopleTotal, opportunities: totals?.opportunityTotal }}
        canRegister={membership.role !== "ASSISTANT"}
        registerSlot={register(listings.map((l) => ({ id: l.id, name: l.name })))}
      />
    );
  }

  const kind = params.view === "opportunities" ? "opportunities" : "people";
  const stage = STAGES.includes(params.stage ?? "") ? params.stage! : "ALL";
  const page = Math.max(1, Math.floor(Number(params.page) || 1));
  const sort = SORTS.includes(params.sort ?? "") && (kind === "opportunities" || !["nextAction", "waiting"].includes(params.sort!)) ? params.sort! : "activity";

  const api = new URLSearchParams({ view: kind, page: String(page), stage, sort });
  for (const key of PASSTHROUGH) {
    const value = params[key]?.slice(0, 120);
    if (value) api.set(key, value);
  }
  if (dayStart(params.from)) api.set("from", dayStart(params.from)!);
  if (dayEnd(params.to)) api.set("to", dayEnd(params.to)!);

  const [data, assignees, buildings, listings, queue] = await Promise.all([
    workspaceFetch<WorkspaceContacts>(token, `/organizations/contacts?${api}`).catch(() => null),
    broad ? getLeadAssignees(token).catch(() => []) : Promise.resolve([]),
    broad ? getOrganizationBuildings(token).catch(() => []) : Promise.resolve([]),
    listingsPromise,
    queuePromise,
  ]);
  const people = assignees.map((a) => ({ memberId: a.memberId, name: a.name }));

  return (
    <ContactsView
      data={data}
      kind={kind}
      userId={user.id}
      organizationId={membership.organization.id}
      isManager={isManager}
      broad={broad}
      canRegister={membership.role !== "ASSISTANT"}
      assignees={people}
      taskMembers={isManager ? people : []}
      buildings={buildings.map((b) => ({ id: b.id, name: b.name }))}
      listings={listings.map((l) => ({ id: l.id, name: l.name }))}
      unassignedCount={seesQueue ? queue?.summary?.total ?? 0 : null}
    />
  );
}
