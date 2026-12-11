import { requireWorkspace, workspaceFetch } from "@/lib/workspace";
import { getOrganizationListings, getMyAssignedListings } from "@/lib/organizations-api";
import { InterestFormsView } from "@/components/interest-forms/InterestFormsView";
import type { InterestFormFilter, InterestFormsPage } from "@/lib/interest-forms";

export const metadata = { title: "Fichas de interesse" };

const BROAD = ["OWNER", "ADMIN", "MANAGER", "ASSISTANT"];
type Params = Partial<Record<string, string>>;

/**
 * Fichas de interesse. `?imovel=<id>` abre o "Gerar ficha" com o imóvel já escolhido (atalho da
 * lista de imóveis).
 */
export default async function InterestForms({ searchParams }: { searchParams: Promise<Params> }) {
  const { token, membership } = await requireWorkspace("/empresa/fichas");
  const params = await searchParams;
  const filter: InterestFormFilter = params.status === "PENDING" || params.status === "RECEIVED" ? params.status : "ALL";
  const page = Math.max(1, Math.floor(Number(params.page) || 1));
  const query = new URLSearchParams({ status: filter, page: String(page) });

  const [data, listings] = await Promise.all([
    workspaceFetch<InterestFormsPage>(token, `/interest-forms?${query}`).catch(() => null),
    (BROAD.includes(membership.role) ? getOrganizationListings(token) : getMyAssignedListings(token)).catch(() => []),
  ]);
  // Só imóvel publicado e disponível aceita ficha.
  const available = listings.filter((l) => l.status === "APPROVED").map((l) => ({ id: l.id, name: l.name }));
  const preselect = params.imovel && available.some((l) => l.id === params.imovel) ? params.imovel : undefined;

  return <InterestFormsView data={data} filter={filter} listings={available} preselectListingId={preselect} />;
}
