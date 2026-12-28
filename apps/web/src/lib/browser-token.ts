import { refreshBrowserTokenAction } from "@/lib/actions/browser-token";

/**
 * Chave do navegador: a página recebe só uma chave de 30 minutos (a sessão de 7 dias fica no
 * cookie protegido). Antes de vencer, ela é renovada pelo servidor do site, sem a pessoa perceber.
 * Só no navegador: no servidor cada requisição já recebe uma chave nova.
 */
type Current = { token: string; userId: string | null; exp: number };
let current: Current | null = null;
let inflight: Promise<string | null> | null = null;

const RENEW_BEFORE_MS = 2 * 60_000;

function decode(token: string): { userId: string | null; exp: number } {
  try {
    const part = token.split(".")[1] ?? "";
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return { userId: typeof json.id === "string" ? json.id : null, exp: typeof json.exp === "number" ? json.exp * 1000 : 0 };
  } catch {
    return { userId: null, exp: 0 };
  }
}

/** De quem é a chave (só para separar listas na tela; quem confere a chave é o servidor). */
export const tokenUserId = (token: string) => decode(token).userId;

/** Chave válida para agora, partindo da que a página trouxe (`seed`). */
export async function freshToken(seed: string): Promise<string> {
  if (typeof window === "undefined") return seed;
  const fromSeed = decode(seed);
  // Outra pessoa entrou, ou a página trouxe uma chave mais nova: ela passa a valer.
  if (!current || current.userId !== fromSeed.userId || fromSeed.exp > current.exp) current = { token: seed, ...fromSeed };
  if (current.exp - Date.now() > RENEW_BEFORE_MS) return current.token;
  inflight ??= refreshBrowserTokenAction()
    .catch(() => null)
    .finally(() => { inflight = null; });
  const renewed = await inflight;
  if (renewed) current = { token: renewed, ...decode(renewed) };
  return current.token;
}

/** `fetch` que troca a chave do cabeçalho `Authorization` pela válida no momento. */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  if (typeof window === "undefined") return fetch(input, init);
  const headers = new Headers(init.headers);
  const auth = headers.get("Authorization");
  if (auth?.startsWith("Bearer ")) headers.set("Authorization", `Bearer ${await freshToken(auth.slice(7))}`);
  return fetch(input, { ...init, headers });
}
