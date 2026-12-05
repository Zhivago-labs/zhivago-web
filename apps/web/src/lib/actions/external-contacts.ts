"use server";

import { revalidatePath } from "next/cache";
import { getApiUrl } from "@/lib/api";
import { getToken } from "@/lib/session";
import type { LinkPreview } from "@/lib/external-contacts";

export type ExternalFormState = { error?: string; ok?: string } | undefined;

async function call<T>(path: string, method: string, body: unknown, fallback: string): Promise<{ error: string } | { data: T }> {
  const token = await getToken();
  if (!token) return { error: "Sessão expirada. Entre novamente." };
  try {
    const res = await fetch(`${getApiUrl()}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body ?? {}),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : fallback };
    return { data: data as T };
  } catch {
    return { error: "Sem conexão com o servidor. Tente de novo." };
  }
}

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

// datetime-local chega sem fuso; a imobiliária opera no horário de Brasília (a web roda em UTC).
function brasiliaIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(`${value.length === 16 ? `${value}:00` : value}-03:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function revalidate() {
  revalidatePath("/empresa/contatos", "layout");
  revalidatePath("/empresa");
  revalidatePath("/empresa/precisa-de-mim");
}

/** Criar (sem `id`) ou editar (com `id`) um contato de fora do site. */
export async function saveExternalContactAction(_prev: ExternalFormState, formData: FormData): Promise<ExternalFormState> {
  const id = text(formData, "id");
  const name = text(formData, "name");
  const phone = text(formData, "phone");
  const email = text(formData, "email");
  if (name.length < 2) return { error: "Informe o nome do contato." };
  if (!phone && !email) return { error: "Informe o telefone ou o e-mail do contato." };
  const body: Record<string, unknown> = {
    name,
    phone: phone || null,
    email: email || null,
    channel: text(formData, "channel") || "PHONE",
    interest: text(formData, "interest") || null,
    note: text(formData, "note") || null,
    listingId: text(formData, "listingId") || null,
    nextStep: text(formData, "nextStep") || null,
    nextStepAt: brasiliaIso(text(formData, "nextStepAt")),
  };
  const responsibleId = text(formData, "responsibleId");
  if (responsibleId) body.responsibleId = responsibleId;
  const result = await call(id ? `/external-contacts/${id}` : "/external-contacts", id ? "PATCH" : "POST", body, "Não foi possível salvar o contato.");
  if ("error" in result) return { error: result.error };
  revalidate();
  return { ok: id ? "Contato atualizado." : `Contato de ${name} registrado.` };
}

export async function setExternalContactStatusAction(id: string, status: "OPEN" | "ARCHIVED"): Promise<{ error?: string }> {
  const result = await call(`/external-contacts/${id}`, "PATCH", { status }, "Não foi possível atualizar o contato.");
  if ("error" in result) return { error: result.error };
  revalidate();
  return {};
}

/** 1º passo do vínculo: quem é a conta (dados mascarados) para a equipe confirmar. */
export async function previewExternalLinkAction(id: string, contact: string): Promise<{ error: string } | LinkPreview> {
  const value = contact.trim();
  const body = !value ? {} : value.includes("@") ? { email: value } : { phone: value };
  const result = await call<LinkPreview>(`/external-contacts/${id}/link-preview`, "POST", body, "Não foi possível procurar a conta.");
  return "error" in result ? { error: result.error } : result.data;
}

/** 2º passo: confirma a conta mostrada e o imóvel; vira oportunidade. */
export async function confirmExternalLinkAction(
  id: string,
  input: { userId: string; listingId: string; lookup: LinkPreview["lookup"] },
): Promise<{ error: string } | { leadId: string; created: boolean; customerName: string }> {
  const result = await call<{ leadId: string; created: boolean; customer: { name: string } }>(
    `/external-contacts/${id}/link`,
    "POST",
    { ...input.lookup, userId: input.userId, listingId: input.listingId },
    "Não foi possível vincular o contato.",
  );
  if ("error" in result) return { error: result.error };
  // Sem revalidar aqui: atualizar a lista agora desmontaria a linha (e o diálogo com a confirmação).
  // O diálogo pede a atualização ao fechar; a ficha da oportunidade é sempre buscada na hora.
  return { leadId: result.data.leadId, created: result.data.created, customerName: result.data.customer.name };
}
