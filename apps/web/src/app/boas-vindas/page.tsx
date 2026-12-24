import { safeRedirectTarget } from "@/lib/safe-redirect";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/auth/OnboardingForm";
import { SiteFooter } from "@/components/SiteFooter";
import { AuthBackgroundPreload } from "@/components/auth/AuthBackgroundPreload";
import { getSessionUserStrict } from "@/lib/session";
import styles from "../cadastro/page.module.css";

export const metadata: Metadata = {
  title: "Boas-vindas | Zhivago",
};

type Props = { searchParams: Promise<{ next?: string }> };

/** Escolha do tipo de uso (pessoal ou imobiliária) após o 1º login com Google. */
export default async function WelcomePage({ searchParams }: Props) {
  const { next } = await searchParams;
  const user = await getSessionUserStrict();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/boas-vindas${next ? `?next=${encodeURIComponent(safeRedirectTarget(next, "/imoveis"))}` : ""}`)}`);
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
    <main className={styles.main}>
      <AuthBackgroundPreload />
      <div className={styles.contentArea}>
        <div className={styles.authCard}>
          <div className={styles.cardBody}>
            <OnboardingForm firstName={user.name.split(" ")[0] ?? user.name} next={safeNext} inviteCode={inviteCode} />
          </div>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
