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
export const getBrowserToken = cache(async (): Promise<string | null> => {
  const session = await getToken();
  if (!session) return null;
  try {
    const res = await fetch(`${getApiUrl()}/auth/browser-token`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { token?: string };
    return data.token ?? null;
  } catch {
    return null;
  }
});

// Uma leitura por renderização no servidor, sem compartilhar sessões entre requisições.
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = await getToken();
  if (!token) return null;

  try {
    const res = await fetch(`${getApiUrl()}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
});

/**
 * Para páginas que exigem login. Redireciona para /login (preservando o destino)
 * quando não há sessão válida; caso contrário devolve o token para chamadas à API.
 */
export async function requireAuth(redirectTo: string): Promise<{ token: string; user: SessionUser }> {
  const token = await getToken();
  const user = token ? await getSessionUser() : null;

  if (!token || !user) {
    redirect(`/login?next=${encodeURIComponent(redirectTo)}`);
  }

  // Conta criada via Google sem tipo de uso definido: escolhe primeiro, depois segue pro destino.
  if (!user.onboardingCompleted) {
    redirect(`/boas-vindas?next=${encodeURIComponent(redirectTo)}`);
  }

  // Páginas passam este token a componentes do navegador: entrega a chave curta, nunca a sessão.
  const browserToken = await getBrowserToken();
  if (!browserToken) redirect(`/login?next=${encodeURIComponent(redirectTo)}`);
  return { token: browserToken, user };
}
