/**
 * Vocabulário único do estado de um anúncio, com três perguntas separadas (mesma regra de
 * `lib/listing-states.ts` da API):
 *
 * - Publicação: está no ar? Rascunho, aguardando aprovação da imobiliária, publicado, devolvido
 *   para ajustes ou arquivado. Pessoa física publica direto; anúncio de imobiliária é aprovado pela
 *   própria equipe — nenhum dos dois é "verificado" por isso.
 * - Disponibilidade comercial: publicado, ainda dá para negociar? Disponível, vendido ou alugado.
 * - Verificação documental: os documentos da IMOBILIÁRIA foram conferidos pela Zhivago. Não diz nada
 *   sobre o imóvel e não depende da aprovação do anúncio.
 */

export type Publication = "DRAFT" | "IN_REVIEW" | "PUBLISHED" | "REJECTED" | "ARCHIVED";
export type Availability = "AVAILABLE" | "SOLD" | "RENTED";
export type StateTone = "slate" | "amber" | "green" | "red" | "blue" | "violet";

export function publicationOf(status: string): Publication {
  if (status === "DRAFT") return "DRAFT";
  if (status === "PENDING") return "IN_REVIEW";
  if (status === "REJECTED") return "REJECTED";
  if (status === "REMOVED") return "ARCHIVED";
  return "PUBLISHED";
}

export function availabilityOf(status: string): Availability | null {
  if (status === "SOLD") return "SOLD";
  if (status === "RENTED") return "RENTED";
  return status === "APPROVED" ? "AVAILABLE" : null;
}

const PUBLICATION: Record<Publication, { label: string; hint: string; tone: StateTone }> = {
  DRAFT: { label: "Rascunho", hint: "Não aparece na busca", tone: "slate" },
  IN_REVIEW: { label: "Aguardando aprovação", hint: "A equipe da imobiliária precisa aprovar", tone: "amber" },
  PUBLISHED: { label: "Publicado", hint: "No ar", tone: "green" },
  REJECTED: { label: "Devolvido para ajustes", hint: "Corrija e envie de novo", tone: "red" },
  ARCHIVED: { label: "Arquivado", hint: "Fora da busca; histórico preservado", tone: "slate" },
};

const AVAILABILITY: Record<Availability, { label: string; hint: string; tone: StateTone }> = {
  AVAILABLE: { label: "Disponível", hint: "Aparece na busca e recebe contatos", tone: "green" },
  SOLD: { label: "Vendido", hint: "Negócio fechado; sai da busca", tone: "blue" },
  RENTED: { label: "Alugado", hint: "Ocupado; sai da busca até ser liberado", tone: "violet" },
};

export function publicationLabel(status: string) {
  return PUBLICATION[publicationOf(status)];
}

export function availabilityLabel(status: string) {
  const availability = availabilityOf(status);
  return availability ? AVAILABILITY[availability] : null;
}

/**
 * Rótulo curto de um só status (listas compactas): o que importa naquele momento — fora do ar,
 * diz a publicação; no ar, diz a disponibilidade.
 */
export function listingStatusLabel(status: string): { label: string; hint: string; tone: StateTone } {
  return availabilityLabel(status) ?? publicationLabel(status);
}

export const ADVERTISER_VERIFIED_HINT = "Documentos da imobiliária conferidos pela Zhivago. Não é uma garantia sobre o imóvel.";
