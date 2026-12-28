import { cache } from "react";
import { redirect } from "next/navigation";
import { getToken, getSessionUserStrict, requireAuth } from "./session";
import { getMyOrganization } from "./organizations-api";
import { getApiUrl } from "./api";
import { getConversation } from "./chat-api";
import type { SessionUser } from "./session";

/**
 * Sessão + vínculo com imobiliária, SEM forçar login. O layout do grupo (workspace) envolve rotas
 * que tratam visitante de jeitos diferentes (convite de equipe, /anuncios, /inbox…): cada página
 * faz o próprio requireAuth com o destino certo. Forçar login aqui mandava todo mundo para
 * /login?next=/empresa e perdia o destino (inclusive o token do convite).
 */
export const getWorkspaceSession = cache(async () => {
  const token = await getToken();
  if (!token) return { token: null, user: null, membership: null };
  // As duas consultas saem juntas (cada uma é validada pela API), mas quem manda é a sessão: se ela não
  // vale, o erro do vínculo é ignorado e a pessoa segue como visitante.
  const organization = getMyOrganization(token);
  organization.catch(() => {});
  const user = await getSessionUserStrict();
  if (!user) return { token: null, user: null, membership: null };
  return { token, user, membership: await organization };
});

/** Sessão, chave curta e vínculo são consultados em paralelo, uma vez por requisição.
 * A página só recebe a chave curta e ainda decide o destino de quem não tem vínculo. */
export async function getAuthenticatedWorkspace(path: string) {
  const [auth, { membership }] = await Promise.all([requireAuth(path), getWorkspaceSession()]);
  return { ...auth, membership };
}

/** Páginas /empresa/*: exigem login e vínculo ativo; sem vínculo, voltam ao perfil pessoal com explicação. */
export async function requireWorkspace(path = "/empresa") {
  const { token, user, membership } = await getAuthenticatedWorkspace(path);
  if (!membership) redirect("/dashboard?aviso=sem-vinculo");
  return { token, user, membership };
}

/**
 * Início de quem acabou de entrar: imobiliária com vínculo ativo abre no CRM; conta de imobiliária sem
 * vínculo, no painel; as demais, na busca. Sem resposta sobre o vínculo, o painel (que serve a todos).
 */
export async function homeHref(user: Pick<SessionUser, "accountType" | "role">, token: string | null): Promise<string> {
  if (user.accountType !== "AGENCY" || user.role === "ADMIN") return "/imoveis";
  const membership = token ? await getMyOrganization(token).catch(() => null) : null;
  return membership ? "/empresa" : "/dashboard";
}

/** Onde abrir as mensagens (ou uma conversa): cada uma na caixa do perfil a que pertence. */
export async function inboxHref(conversationId?: string): Promise<string> {
  const { token, user, membership } = await getWorkspaceSession();
  const open = encodeURIComponent(conversationId ?? "true");
  if (membership && token && conversationId) {
    const conversation = await getConversation(token, conversationId).catch(() => null);
    if (conversation?.inboxScope === "organization") return `/empresa/mensagens?c=${open}`;
  }
  const personalHome = user && user.role !== "ADMIN" && (membership || user.accountType === "AGENCY") ? "/dashboard" : "/imoveis";
  return `${personalHome}?openChat=${open}`;
}

export async function workspaceFetch<T>(token: string, path: string): Promise<T> {
  const response = await fetch(`${getApiUrl()}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!response.ok) throw new Error(`Não foi possível carregar os dados (${response.status}).`);
  return response.json();
}
