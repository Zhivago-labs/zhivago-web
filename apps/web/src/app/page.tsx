import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { Listing } from "@zhivago/shared";
import { getCatalogHome, type CatalogHome } from "@/lib/catalog";
import { getSessionUser } from "@/lib/session";
import { thumbnailUrl } from "@/lib/images";
import { ModalitiesSection, type ModalityTile } from "@/components/landing/ModalitiesSection";
import { LandingNav } from "@/components/landing/LandingNav";
import { HomeHero } from "@/components/landing/HomeHero";
import { LocationsSection } from "@/components/landing/LocationsSection";
import { FeaturedListingsSection } from "@/components/landing/FeaturedListingsSection";
import { WhyZhivagoSection } from "@/components/landing/WhyZhivagoSection";
import { ChatSection } from "@/components/landing/ChatSection";
import { ListYourPropertySection } from "@/components/landing/ListYourPropertySection";
import { AgencyTeaserSection } from "@/components/landing/AgencyTeaserSection";
import { FaqSection } from "@/components/landing/FaqSection";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { fraunces, inter } from "@/components/landing/fonts";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: { absolute: "Zhivago — Imóveis para comprar, alugar ou temporada" },
  description:
    "Encontre casas e apartamentos para comprar, alugar ou ficar por temporada e fale direto com quem anuncia pelo chat do Zhivago.",
};

// Carrossel: poucos e bons — 6 destaques que passam sozinhos, em vez de uma grade longa.
const FEATURED_LIMIT = 6;

const MODALITIES: { categoria: ModalityTile["categoria"]; operationType: Listing["operationType"]; title: string; text: string }[] = [
  { categoria: "venda", operationType: "SALE", title: "Comprar", text: "Casas e apartamentos para chamar de seus." },
  { categoria: "aluguel", operationType: "MONTHLY_RENT", title: "Alugar", text: "Para morar por meses, com contrato mensal." },
  { categoria: "temporada", operationType: "DAILY_RENT", title: "Temporada", text: "Diárias para viajar, descansar ou trabalhar." },
];

export default async function LandingPage() {
  const user = await getSessionUser();

  if (user) {
    if (!user.onboardingCompleted) redirect("/boas-vindas");
    const isAgencyAccount = user.accountType === "AGENCY" && user.role !== "ADMIN";
    redirect(isAgencyAccount ? "/dashboard" : "/imoveis");
  }

  // Resumo calculado na API (destaques com foto, contagens e fotos por modalidade e cidade,
  // sugestões do "Onde") — a home não baixa mais o catálogo inteiro.
  let home: CatalogHome = { featured: [], modalities: [], cities: [], suggestions: [], total: 0 };
  let loadError = false;
  try {
    home = await getCatalogHome();
  } catch {
    loadError = true;
  }

  const featured = home.featured.slice(0, FEATURED_LIMIT);
  const modalityTiles: ModalityTile[] = MODALITIES.map(({ operationType, ...tile }) => {
    const summary = home.modalities.find((m) => m.operationType === operationType);
    return { ...tile, count: summary?.count ?? 0, image: summary?.image ?? null };
  });
  const cityImages: Record<string, string> = {};
  for (const city of home.cities) {
    const thumb = thumbnailUrl(city.image ?? undefined);
    if (thumb) cityImages[city.query] = thumb;
  }

  return (
    <div className={`${styles.landingRoot} ${fraunces.variable} ${inter.variable}`}>
      <LandingNav />
      <main>
        <HomeHero suggestions={home.suggestions} />
        <FeaturedListingsSection listings={featured} loadError={loadError} />
        <ModalitiesSection tiles={modalityTiles} />
        <LocationsSection cities={home.cities.map(({ label, query, count }) => ({ label, query, count }))} images={cityImages} />
        <WhyZhivagoSection />
        <ChatSection />
        <ListYourPropertySection />
        <AgencyTeaserSection />
        <FaqSection />
      </main>
      <LandingFooter />
    </div>
  );
}
