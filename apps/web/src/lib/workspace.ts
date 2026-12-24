import { cache } from "react";
import { redirect } from "next/navigation";
import { getToken, getSessionUserStrict, requireAuth } from "./session";
import { getMyOrganization } from "./organizations-api";
import { getApiUrl } from "./api";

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

/** Páginas /empresa/*: exigem login e vínculo ativo; sem vínculo, vão para a tela de equipe/ingresso. */
export async function requireWorkspace(path = "/empresa") {
  const { token, user, membership } = await getAuthenticatedWorkspace(path);
  if (!membership) redirect("/equipe");
  return { token, user, membership };
}

export async function workspaceFetch<T>(token: string, path: string): Promise<T> {
  const response = await fetch(`${getApiUrl()}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!response.ok) throw new Error(`Não foi possível carregar os dados (${response.status}).`);
  return response.json();
}
