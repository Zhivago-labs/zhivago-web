"use server";

import { revalidatePath } from "next/cache";
import { getApiUrl } from "@/lib/api";
import { getToken } from "@/lib/session";
import type { InterestFormItem } from "@/lib/interest-forms";

async function call<T>(path: string, body: unknown, fallback: string): Promise<{ error: string } | { data: T | null }> {
  const token = await getToken();
  if (!token) return { error: "Sessão expirada. Entre novamente." };
  try {
    const res = await fetch(`${getApiUrl()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body ?? {}),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : fallback };
    return { data: data as T | null };
  } catch {
    return { error: "Sem conexão com o servidor. Tente de novo." };
  }
}

export async function createInterestFormAction(input: {
  listingId: string;
  contactName?: string;
  contactPhone?: string;
  askVisit?: boolean;
}): Promise<{ error: string } | { form: InterestFormItem }> {
  if (!input.listingId) return { error: "Escolha o imóvel." };
  const result = await call<InterestFormItem>("/interest-forms", {
    listingId: input.listingId,
    contactName: input.contactName?.trim() || null,
    contactPhone: input.contactPhone?.trim() || null,
    askVisit: !!input.askVisit,
  }, "Não foi possível gerar a ficha.");
  if ("error" in result) return { error: result.error };
  // Sem revalidar aqui: atualizar a lista agora fecharia o diálogo com o link recém-gerado.
  return { form: result.data! };
}

export async function cancelInterestFormAction(id: string): Promise<{ error?: string }> {
  const result = await call(`/interest-forms/${encodeURIComponent(id)}/cancel`, {}, "Não foi possível cancelar a ficha.");
  if ("error" in result) return { error: result.error };
  revalidatePath("/empresa/fichas");
  return {};
}
