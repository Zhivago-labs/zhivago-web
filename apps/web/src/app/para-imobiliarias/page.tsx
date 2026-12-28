import type { Metadata } from "next";
import { LandingNav } from "@/components/landing/LandingNav";
import { BusinessHero } from "@/components/landing/business/BusinessHero";
import { JourneySection } from "@/components/landing/business/JourneySection";
import { ShowcaseSection } from "@/components/landing/business/ShowcaseSection";
import { TeamSection } from "@/components/landing/business/TeamSection";
import { StartSection } from "@/components/landing/business/StartSection";
import { FinalCta } from "@/components/landing/business/FinalCta";
import { BUSINESS_FAQ } from "@/components/landing/business/business-faq";
import { FaqSection } from "@/components/landing/FaqSection";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { fraunces, inter } from "@/components/landing/fonts";
import { getSessionUser, getToken } from "@/lib/session";
import { homeHref } from "@/lib/workspace";
import rootStyles from "../page.module.css";

export const metadata: Metadata = {
  title: "Para imobiliárias",
  description:
    "Publique os imóveis da sua imobiliária no Zhivago, tenha uma vitrine com a sua marca e organize leads, equipe e negociações em um CRM integrado ao marketplace.",
};

export default async function ParaImobiliariasPage() {
  // Diferente da home, esta página não redireciona quem já entrou: só troca "Entrar" pelo caminho da conta.
  const user = await getSessionUser();
  const account = user
    ? user.accountType === "AGENCY" && user.role !== "ADMIN" ? { href: await homeHref(user, await getToken()), label: "Meu painel" } : { href: "/imoveis", label: "Ver imóveis" }
    : undefined;

  return (
    <div className={`${rootStyles.landingRoot} ${fraunces.variable} ${inter.variable}`}>
      <LandingNav current="/para-imobiliarias" account={account} />
      <main>
        <BusinessHero signedIn={!!user} />
        <JourneySection />
        <ShowcaseSection />
        <TeamSection />
        <StartSection />
        <FaqSection items={BUSINESS_FAQ} title="Perguntas de imobiliárias" />
        <FinalCta signedIn={!!user} />
      </main>
      <LandingFooter />
    </div>
  );
}
