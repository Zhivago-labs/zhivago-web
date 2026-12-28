import { safeRedirectTarget } from "@/lib/safe-redirect";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/auth/OnboardingForm";
import { getSessionUserStrict } from "@/lib/session";

export const metadata: Metadata = {
  title: "Boas-vindas",
};

type Props = { searchParams: Promise<{ next?: string; tipo?: string }> };

/** Escolha do tipo de uso (pessoal ou imobiliária) após o 1º login com Google. */
export default async function WelcomePage({ searchParams }: Props) {
  const { next, tipo } = await searchParams;
  const user = await getSessionUserStrict();

  if (!user) {
    const params = new URLSearchParams();
    if (tipo === "imobiliaria") params.set("tipo", tipo);
    if (next) params.set("next", safeRedirectTarget(next, "/imoveis"));
    const query = params.toString();
    redirect(`/login?next=${encodeURIComponent(query ? `/boas-vindas?${query}` : "/boas-vindas")}`);
  }
  if (user.onboardingCompleted) {
    const isAgencyAccount = user.accountType === "AGENCY" && user.role !== "ADMIN";
    redirect(safeRedirectTarget(next, isAgencyAccount ? "/dashboard" : "/imoveis"));
  }

  const safeNext = safeRedirectTarget(next, "") || undefined;
  // Link de convite da imobiliária: já abre em "Tenho um código" com o código preenchido.
  const inviteCode = safeNext?.startsWith("/entrar-imobiliaria")
    ? new URL(safeNext, "https://zhivago.local").searchParams.get("codigo")?.slice(0, 12) || undefined
    : undefined;

  return (
    <OnboardingForm
      firstName={user.name.split(" ")[0] ?? user.name}
      next={safeNext}
      inviteCode={inviteCode}
      initialUsage={tipo === "imobiliaria" ? "AGENCY" : "INDIVIDUAL"}
    />
  );
}
