"use server";

import { revalidatePath } from "next/cache";
import { getApiUrl } from "@/lib/api";
import { getToken } from "@/lib/session";

/** Resultado simples das ações da fila "Sem responsável" (chamadas direto do cliente). */
export type QueueActionResult = { ok: true; message: string } | { ok: false; message: string };

async function post(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null }> {
  const token = await getToken();
  if (!token) return { ok: false, status: 401, data: { error: "Sessão expirada. Entre novamente." } };
  const res = await fetch(`${getApiUrl()}${path}`, {
    method: "POST",
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (!res) return { ok: false, status: 0, data: { error: "Não foi possível conectar ao servidor." } };
  return { ok: res.ok, status: res.status, data: await res.json().catch(() => null) };
}

const errorOf = (data: Record<string, unknown> | null, fallback: string) =>
  typeof data?.error === "string" ? data.error : fallback;

function refresh() {
  revalidatePath("/empresa/contatos", "layout");
  revalidatePath("/empresa");
  revalidatePath("/imobiliaria");
}

/** "Pegar" para si. Se outra pessoa pegou antes, o backend responde 409 com a mensagem certa. */
export async function claimFromQueue(leadId: string): Promise<QueueActionResult> {
  const result = await post(`/leads/${encodeURIComponent(leadId)}/claim`, undefined);
  refresh();
  return result.ok ? { ok: true, message: "Oportunidade é sua agora." } : { ok: false, message: errorOf(result.data, "Não foi possível pegar a oportunidade.") };
}

/** Atribui uma ou várias oportunidades da fila a um responsável escolhido pela gestão. */
export async function assignFromQueue(leadIds: string[], brokerMemberId: string): Promise<QueueActionResult> {
  if (!leadIds.length) return { ok: false, message: "Selecione ao menos uma oportunidade." };
  if (!brokerMemberId) return { ok: false, message: "Escolha o responsável." };
  const result = await post("/leads/bulk-assign", { leadIds: leadIds.slice(0, 50), brokerMemberId });
  refresh();
  if (!result.ok) return { ok: false, message: errorOf(result.data, "Não foi possível atribuir.") };
  const data = result.data as { assigned: number; results: { ok: boolean; error?: string }[] };
  const failed = data.results.filter((r) => !r.ok);
  if (failed.length) return { ok: false, message: `${data.assigned} atribuída(s); ${failed.length} não: ${failed[0]?.error ?? ""}` };
  return { ok: true, message: data.assigned === 1 ? "Oportunidade atribuída." : `${data.assigned} oportunidades atribuídas.` };
}

/** Rodízio entre quem pode receber agora. Sem seleção = a fila inteira (até 200, mais antigas primeiro). */
export async function autoDistributeQueue(leadIds?: string[]): Promise<QueueActionResult> {
  const result = await post("/leads/auto-distribute", leadIds?.length ? { leadIds } : {});
  refresh();
  if (!result.ok) return { ok: false, message: errorOf(result.data, "Não foi possível distribuir.") };
  const data = result.data as { assigned: number; considered: number; perMember: { name: string; count: number }[]; noEligible: boolean };
  if (data.assigned === 0) {
    return { ok: false, message: data.noEligible ? "Ninguém da equipe pode receber leads agora (todos pausados ou sem corretor ativo)." : "Nada a distribuir." };
  }
  const who = data.perMember.map((m) => `${m.name} (${m.count})`).join(", ");
  const rest = data.considered - data.assigned;
  return { ok: true, message: `${data.assigned} distribuída(s): ${who}.${rest > 0 ? ` ${rest} continuam na fila.` : ""}` };
}
