import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCatalogHome, type CatalogHome } from "@/lib/catalog";
import { getHomeCollections } from "@/lib/home-collections";
import { getSessionUser } from "@/lib/session";
import { LandingNav } from "@/components/landing/LandingNav";
import { HomeHero } from "@/components/landing/HomeHero";
import { FeaturedListingsSection } from "@/components/landing/FeaturedListingsSection";
import { CollectionsSection } from "@/components/landing/CollectionsSection";
import { ConverseSection } from "@/components/landing/ConverseSection";
import { LocationsSection } from "@/components/landing/LocationsSection";
import { PublishingRulesSection } from "@/components/landing/PublishingRulesSection";
import { ListYourPropertySection } from "@/components/landing/ListYourPropertySection";
import { AgencyTeaserSection } from "@/components/landing/AgencyTeaserSection";
import { FaqSection } from "@/components/landing/FaqSection";
import { HOME_FAQ } from "@/components/landing/home-faq";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { fraunces, inter } from "@/components/landing/fonts";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: { absolute: "Zhivago — Imóveis para comprar, alugar ou temporada" },
  description:
    "Encontre casas e apartamentos para comprar, alugar ou ficar por temporada e fale direto com quem anuncia pelo chat do Zhivago.",
};

// Duas fileiras de três: poucos e bons.
const FEATURED_LIMIT = 6;

export default async function LandingPage() {
  const user = await getSessionUser();

  if (user) {
    if (!user.onboardingCompleted) redirect("/boas-vindas");
    const isAgencyAccount = user.accountType === "AGENCY" && user.role !== "ADMIN";
    redirect(isAgencyAccount ? "/dashboard" : "/imoveis");
  }

  // Resumo calculado na API (destaques com foto, contagens e fotos por modalidade e cidade,
  // sugestões do "Onde") — a home não baixa mais o catálogo inteiro.
  const empty: CatalogHome = { featured: [], modalities: [], cities: [], suggestions: [], total: 0 };
  const [{ home, loadError }, collections] = await Promise.all([
    getCatalogHome().then((home) => ({ home, loadError: false }), () => ({ home: empty, loadError: true })),
    getHomeCollections(),
  ]);

  return (
    <div className={`${styles.landingRoot} ${fraunces.variable} ${inter.variable}`}>
      <LandingNav />
      <main>
        <HomeHero suggestions={home.suggestions} />
        <FeaturedListingsSection listings={home.featured.slice(0, FEATURED_LIMIT)} loadError={loadError} />
        <CollectionsSection collections={collections} />
        <ConverseSection />
        <LocationsSection cities={home.cities.map(({ label, query, count }) => ({ label, query, count }))} />
        <PublishingRulesSection />
        <ListYourPropertySection />
        <AgencyTeaserSection />
        <FaqSection items={HOME_FAQ} />
      </main>
      <LandingFooter />
    </div>
  );
}
