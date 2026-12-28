"use server";

import { safeRedirectTarget } from "@/lib/safe-redirect";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getApiUrl } from "@/lib/api";
import { TOKEN_COOKIE } from "@/lib/session";
import { homeHref } from "@/lib/workspace";
import { requestToJoin } from "@/lib/actions/join-requests";

/** `field`: campo do formulário a que o erro se refere, quando dá para saber. */
export type AuthFormState = { error: string; field?: string } | undefined;
/** `redirectTo`: deu certo; a tela segue para lá com `leaveTo` (lib/leave-to.ts explica por quê). */
export type SignInResult = AuthFormState | { redirectTo: string };

async function setAuthCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 dias — mesma validade do JWT emitido pelo backend
  });
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "error" in data) {
    const error = (data as { error: unknown }).error;
    if (typeof error === "string") return error;
    if (Array.isArray(error) && error[0]?.message) return String(error[0].message);
  }
  return fallback;
}

function extractErrorField(data: unknown): string | undefined {
  const issue = (data as { error?: { path?: unknown[] }[] } | null)?.error;
  const field = Array.isArray(issue) ? issue[0]?.path?.[0] : undefined;
  return typeof field === "string" ? field : undefined;
}

export async function loginAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<SignInResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Preencha e-mail e senha." };
  }

  let token: string;
  // Sem "next" explícito, contas de imobiliária caem no dashboard (back-office) e o
  // resto vai pro marketplace — mesma regra usada em toda a app pra essas contas.
  let isAgencyAccount = false;
  try {
    const res = await fetch(`${getApiUrl()}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: extractErrorMessage(data, "E-mail ou senha inválidos.") };
    }
    token = data.token;
    isAgencyAccount = data.user?.accountType === "AGENCY" && data.user?.role !== "ADMIN";
  } catch {
    return { error: "Não foi possível conectar ao servidor. Tente novamente." };
  }

  await setAuthCookie(token);
  return { redirectTo: safeRedirectTarget(formData.get("next"), await homeHref({ accountType: isAgencyAccount ? "AGENCY" : "INDIVIDUAL", role: "USER" }, token)) };
}

export async function registerAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<SignInResult> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const accountType = formData.get("accountType") === "AGENCY" ? "AGENCY" : "INDIVIDUAL";
  const companyName = String(formData.get("companyName") ?? "").trim();
  const document = String(formData.get("document") ?? "").trim();
  const creci = String(formData.get("creci") ?? "").trim();

  if (!name || !email || !password || !confirmPassword) {
    return { error: "Preencha todos os campos." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Digite um e-mail válido (ex: nome@email.com)." };
  }
  if (password.length < 6) {
    return { error: "A senha deve ter no mínimo 6 caracteres." };
  }
  if (password !== confirmPassword) {
    return { error: "A confirmação de senha não confere." };
  }
  if (accountType === "AGENCY" && (!companyName || !document)) {
    return { error: "Preencha o nome fantasia e o CNPJ (ou CPF) da imobiliária." };
  }

  let token: string;
  try {
    const res = await fetch(`${getApiUrl()}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password,
        accountType,
        ...(accountType === "AGENCY" ? { companyName, document, creci: creci || undefined } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      // 409 = e-mail já cadastrado.
      return { error: extractErrorMessage(data, "Erro ao cadastrar."), field: res.status === 409 ? "email" : extractErrorField(data) };
    }
    token = data.token;
  } catch {
    return { error: "Não foi possível conectar ao servidor. Tente novamente." };
  }

  await setAuthCookie(token);
  return { redirectTo: safeRedirectTarget(formData.get("next"), await homeHref({ accountType, role: "USER" }, token)) };
}

/**
 * Login/cadastro com Google: troca o ID token do Firebase (obtido no navegador) pelo JWT do backend.
 * Conta nova cai na escolha do tipo de uso (/boas-vindas), já no perfil marcado no cadastro (`agency`);
 * conta existente segue a regra normal.
 */
export async function firebaseLoginAction(idToken: string, next?: string, agency?: boolean): Promise<SignInResult> {
  if (!idToken) {
    return { error: "Não foi possível entrar com o Google. Tente novamente." };
  }

  let token: string;
  let needsOnboarding = false;
  let isAgencyAccount = false;
  try {
    const res = await fetch(`${getApiUrl()}/auth/firebase`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: extractErrorMessage(data, "Não foi possível entrar com o Google.") };
    }
    token = data.token;
    needsOnboarding = data.user?.onboardingCompleted === false;
    isAgencyAccount = data.user?.accountType === "AGENCY" && data.user?.role !== "ADMIN";
  } catch {
    return { error: "Não foi possível conectar ao servidor. Tente novamente." };
  }

  await setAuthCookie(token);
  const target = safeRedirectTarget(next ?? null, "");
  if (needsOnboarding) {
    const params = new URLSearchParams();
    if (agency) params.set("tipo", "imobiliaria");
    if (target) params.set("next", target);
    const query = params.toString();
    return { redirectTo: query ? `/boas-vindas?${query}` : "/boas-vindas" };
  }
  return { redirectTo: target || (await homeHref({ accountType: isAgencyAccount ? "AGENCY" : "INDIVIDUAL", role: "USER" }, token)) };
}

/** Escolha do tipo de uso (pessoal ou imobiliária) de quem entrou pela 1ª vez com o Google. */
export async function completeOnboardingAction(
  _prevState: AuthFormState,
  formData: FormData
): Promise<SignInResult> {
  const accountType = formData.get("accountType") === "AGENCY" ? "AGENCY" : "INDIVIDUAL";

  // Corretor com código de convite: não cria imobiliária. O servidor registra o pedido (o dono
  // aprova depois) e já conclui o cadastro; a pessoa acompanha o status em /entrar-imobiliaria.
  if (accountType === "AGENCY" && formData.get("agencyMode") === "join") {
    const result = await requestToJoin(String(formData.get("code") ?? ""));
    if (result) return result;
    redirect("/entrar-imobiliaria");
  }

  const companyName = String(formData.get("companyName") ?? "").trim();
  const document = String(formData.get("document") ?? "").trim();
  const creci = String(formData.get("creci") ?? "").trim();

  if (accountType === "AGENCY" && (!companyName || !document)) {
    return { error: "Preencha o nome fantasia e o CNPJ (ou CPF) da imobiliária." };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(TOKEN_COOKIE)?.value;
  if (!token) redirect("/login");

  try {
    const res = await fetch(`${getApiUrl()}/auth/onboarding`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        accountType,
        ...(accountType === "AGENCY" ? { companyName, document, creci: creci || undefined } : {}),
      }),
    });
    // 409 = tipo já definido (ex.: duas abas) — segue para a área da conta normalmente.
    if (!res.ok && res.status !== 409) {
      const data = await res.json().catch(() => null);
      return { error: extractErrorMessage(data, "Não foi possível salvar sua escolha."), field: extractErrorField(data) };
    }
  } catch {
    return { error: "Não foi possível conectar ao servidor. Tente novamente." };
  }

  return { redirectTo: safeRedirectTarget(formData.get("next"), await homeHref({ accountType, role: "USER" }, token)) };
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(TOKEN_COOKIE);
  redirect("/");
}
