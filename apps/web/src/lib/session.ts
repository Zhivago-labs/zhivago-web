import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getApiUrl } from "@/lib/api";
import type { AccountType } from "@zhivago/shared";

export const TOKEN_COOKIE = "zhivago_token";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  role: string;
  status: string;
  createdAt: string;
  accountType: AccountType;
  companyName: string | null;
  creci: string | null;
  verified: boolean;
  /** false enquanto quem entrou com o Google ainda não escolheu o tipo de uso (ver /boas-vindas). */
  onboardingCompleted: boolean;
  /** Contas criadas via Google podem não ter senha definida. */
  hasPassword: boolean;
}

export async function getToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(TOKEN_COOKIE)?.value ?? null;
}

/**
 * Chave curta (30 min) para tudo que pode chegar à página: props de componentes do navegador, chat ao
 * vivo e chamadas feitas no navegador. A sessão de 7 dias (cookie protegido) fica só no servidor do
 * site. Uma por requisição (cache do React).
 */
export const getBrowserToken = cache(async (): Promise<string | null> => (await loadBrowserToken()).value);

const loadBrowserToken = cache(async (): Promise<Lookup<string>> => {
  const result = await sessionFetch<{ token?: string }>("/auth/browser-token", "POST");
  return { value: result.value?.token ?? null, unavailable: result.unavailable };
});

/**
 * `unavailable`: não deu para saber se a sessão vale (limite de requisições, API fora do ar). É
 * diferente de sessão recusada — nesse caso a pessoa continua logada e só precisa tentar de novo.
 */
type Lookup<T> = { value: T | null; unavailable: boolean };

async function sessionFetch<T>(path: string, method: "GET" | "POST"): Promise<Lookup<T>> {
  const session = await getToken();
  if (!session) return { value: null, unavailable: false };
  try {
    const res = await fetch(`${getApiUrl()}${path}`, { method, headers: { Authorization: `Bearer ${session}` }, cache: "no-store" });
    if (res.ok) return { value: (await res.json()) as T, unavailable: false };
    return { value: null, unavailable: ![401, 403, 404].includes(res.status) };
  } catch {
    return { value: null, unavailable: true };
  }
}

// Uma leitura por renderização no servidor, sem compartilhar sessões entre requisições.
const loadSessionUser = cache(() => sessionFetch<SessionUser>("/auth/me", "GET"));

/** Para páginas públicas: sem conseguir ler a sessão, seguem como visitante em vez de falhar. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => (await loadSessionUser()).value);

/** Para áreas com login: falha temporária vira erro com "Tentar novamente", nunca "sem sessão". */
export async function getSessionUserStrict(): Promise<SessionUser | null> {
  const { value, unavailable } = await loadSessionUser();
  if (unavailable) throw new Error("Sessão indisponível no momento.");
  return value;
}

/**
 * Para páginas que exigem login. Redireciona para /login (preservando o destino)
 * quando não há sessão válida; se a API não respondeu, lança erro (tela "Tentar novamente"); caso contrário devolve o token para chamadas à API.
 */
export async function requireAuth(redirectTo: string): Promise<{ token: string; user: SessionUser }> {
  const token = await getToken();
  // Sai junto com a leitura da sessão, para não esperar duas idas à API em fila (nunca rejeita).
  const browserTokenLookup = token ? loadBrowserToken() : null;
  const user = token ? await getSessionUserStrict() : null;

  if (!token || !user || !browserTokenLookup) {
    redirect(`/login?next=${encodeURIComponent(redirectTo)}`);
  }

  // Conta criada via Google sem tipo de uso definido: escolhe primeiro, depois segue pro destino.
  if (!user.onboardingCompleted) {
    redirect(`/boas-vindas?next=${encodeURIComponent(redirectTo)}`);
  }

  // Páginas passam este token a componentes do navegador: entrega a chave curta, nunca a sessão.
  const { value: browserToken, unavailable } = await browserTokenLookup;
  if (unavailable) throw new Error("Sessão indisponível no momento.");
  if (!browserToken) redirect(`/login?next=${encodeURIComponent(redirectTo)}`);
  return { token: browserToken, user };
}
