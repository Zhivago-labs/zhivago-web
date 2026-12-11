/** Contatos de fora do site (telefone, WhatsApp, plantão, indicação) — tipos e rótulos compartilhados. */

export const EXTERNAL_CHANNELS = [
  { value: "PHONE", label: "Telefone" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "WALK_IN", label: "Plantão / visita presencial" },
  { value: "REFERRAL", label: "Indicação" },
  { value: "FORM", label: "Formulário" },
  { value: "OTHER", label: "Outro canal" },
] as const;

export const EXTERNAL_CHANNEL_LABELS: Record<string, string> = Object.fromEntries(EXTERNAL_CHANNELS.map((c) => [c.value, c.label]));

export const EXTERNAL_STATUSES = [
  { value: "OPEN", label: "Em aberto" },
  { value: "LINKED", label: "Viraram oportunidade" },
  { value: "ARCHIVED", label: "Arquivados" },
] as const;
export type ExternalStatus = (typeof EXTERNAL_STATUSES)[number]["value"];

export interface ExternalContact {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  channel: string;
  interest: string | null;
  note: string | null;
  listingId: string | null;
  listing: { id: string; name: string } | null;
  nextStep: string | null;
  nextStepAt: string | null;
  status: ExternalStatus;
  responsibleId: string | null;
  responsible: { id: string; user: { name: string } } | null;
  createdBy: { id: string; user: { name: string } } | null;
  linkedLeadId: string | null;
  linkedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  /** Veio de uma ficha de interesse preenchida pelo próprio cliente. */
  interestForm?: { id: string; submittedAt: string | null } | null;
  canEdit: boolean;
}

export interface ExternalContactsPage {
  items: ExternalContact[];
  total: number;
  page: number;
  limit: number;
  totals: Record<ExternalStatus, number>;
  canCreate: boolean;
  canChooseResponsible: boolean;
}

export interface LinkPreview {
  customer: { id: string; name: string; email: string; phone: string | null };
  lookup: { email: string | null; phone: string | null };
}

/** "2026-12-08T13:00:00.000Z" → valor de <input type="datetime-local"> no horário de Brasília. */
export function toBrasiliaLocalInput(iso: string | null): string {
  if (!iso) return "";
  const shifted = new Date(new Date(iso).getTime() - 3 * 3600_000);
  return shifted.toISOString().slice(0, 16);
}

/** Link de WhatsApp a partir de um telefone brasileiro digitado de qualquer jeito. */
export function whatsappHref(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}`;
}
