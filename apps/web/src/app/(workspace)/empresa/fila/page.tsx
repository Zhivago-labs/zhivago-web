import { redirect } from "next/navigation";

/** A fila "Sem responsável" agora é uma aba de Contatos — links antigos continuam funcionando. */
export default async function UnassignedQueueRedirect({ searchParams }: { searchParams: Promise<{ page?: string; source?: string }> }) {
  const params = await searchParams;
  const query = new URLSearchParams({ view: "unassigned" });
  if (params.source) query.set("source", params.source);
  if (params.page) query.set("page", params.page);
  redirect(`/empresa/contatos?${query}`);
}
