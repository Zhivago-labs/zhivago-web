/** Fichas de interesse — tipos e textos compartilhados entre a área da imobiliária e o link público. */

export type InterestFormState = "PENDING" | "RECEIVED" | "CANCELED" | "EXPIRED";
export type InterestFormFilter = "ALL" | "PENDING" | "RECEIVED";

export const INTEREST_FORM_FILTERS: { value: InterestFormFilter; label: string }[] = [
  { value: "ALL", label: "Todas" },
  { value: "PENDING", label: "Aguardando resposta" },
  { value: "RECEIVED", label: "Recebidas" },
];

export const INTEREST_FORM_STATE_LABELS: Record<InterestFormState, string> = {
  PENDING: "Aguardando resposta",
  RECEIVED: "Recebida",
  CANCELED: "Cancelada",
  EXPIRED: "Vencida",
};

export interface InterestFormItem {
  id: string;
  token: string | null;
  state: InterestFormState;
  contactName: string | null;
  contactPhone: string | null;
  channel: string;
  askVisit: boolean;
  listing: { id: string; name: string };
  createdBy: { id: string; name: string } | null;
  responsible: { id: string; name: string } | null;
  externalContact: { id: string; name: string; phone: string | null; status: string; linkedLeadId: string | null } | null;
  expiresAt: string;
  submittedAt: string | null;
  canceledAt: string | null;
  createdAt: string;
  canCancel: boolean;
}

export interface InterestFormsPage {
  items: InterestFormItem[];
  total: number;
  page: number;
  limit: number;
  totals: Record<InterestFormFilter, number>;
  canCreate: boolean;
}

/** O que o cliente vê ao abrir o link. */
export type PublicInterestForm =
  | {
      state: "PENDING";
      organization: { name: string; logo: string | null };
      listing: {
        id: string; name: string; operationType: string; price: number;
        bairro: string | null; cidade: string | null; uf: string | null;
        bedrooms: number; bathrooms: number; parking: number; privateArea: number | null;
        image: string | null;
      };
      askVisit: boolean;
      contactName: string | null;
    }
  | { state: "RECEIVED" | "CANCELED" | "EXPIRED" | "UNAVAILABLE"; organization: { name: string; logo: string | null } };

export const VISIT_PERIOD_OPTIONS = [
  { value: "MORNING", label: "Manhã" },
  { value: "AFTERNOON", label: "Tarde" },
  { value: "EVENING", label: "Noite" },
  { value: "ANY", label: "Qualquer horário" },
] as const;

export function interestFormUrl(origin: string, token: string): string {
  return `${origin}/ficha/${token}`;
}

/** Mensagem pronta para o corretor mandar pelo WhatsApp (celular ou WhatsApp Web). */
export function interestFormMessage(url: string, listingName: string, contactName?: string | null): string {
  const hello = contactName ? `Olá, ${contactName.split(/\s+/)[0]}!` : "Olá!";
  return `${hello} Para eu dar sequência ao seu atendimento sobre o imóvel "${listingName}", preencha esta ficha rapidinho: ${url}`;
}

/** wa.me com a mensagem: para o número anotado ou, sem número, o WhatsApp pede para escolher o contato. */
export function interestFormWhatsAppHref(message: string, phone?: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  const number = digits.length >= 10 ? (digits.length <= 11 ? `55${digits}` : digits) : "";
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
