import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ListingType } from "@zhivago/shared";
import { searchCatalog, SEARCH_PARAMS } from "@/lib/catalog";
import { getToken } from "@/lib/session";
import { getMyOrganization } from "@/lib/organizations-api";
import { showcaseUrl, type ShowcaseView as View } from "@/lib/showcase-api";
import { FONTS, themeStyle } from "@/lib/showcase-theme";
import type { Category } from "@/components/ListingsExplorer";
import { StreamingListingsExplorer } from "@/components/StreamingListingsExplorer";
import { ShowcaseView } from "./ShowcaseView";
import { ShowcaseViewTracker } from "./ShowcaseViewTracker";
import styles from "./ShowcasePublicPage.module.css";

type RawParams = Record<string, string | string[] | undefined>;

/** Origem pública desta requisição (para canônica, compartilhamento e imagem de prévia). */
export async function siteOrigin(): Promise<string | null> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return null;
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Título, descrição, imagem de compartilhamento e URL canônica (o endereço curto, se publicado). */
export async function showcaseMetadata(view: View | null, fallbackPath: string): Promise<Metadata> {
  // Endereço sem vitrine publicada: fora dos buscadores (o site responde 200 com a página “não encontrada”).
  if (!view) return { title: "Vitrine não encontrada", robots: { index: false, follow: false } };
  const origin = await siteOrigin();
  const path = view.canonicalPath ?? fallbackPath;
  const url = origin ? showcaseUrl(origin, path) : undefined;
  const raw = view.seo.description || view.appearance.subtitle || view.organization.description || `Imóveis de ${view.organization.name} no Zhivago.`;
  const description = raw.length > 160 ? raw.slice(0, 157).trimEnd() + "…" : raw;
  const image = view.seo.imageUrl || view.appearance.coverUrl || view.organization.logo;
  const shareTitle = view.seo.title || view.appearance.title;
  return {
    title: view.seo.title ? { absolute: view.seo.title } : view.appearance.title === view.organization.name ? view.organization.name : `${view.appearance.title} · ${view.organization.name}`,
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: { title: shareTitle, description, url, type: "website", siteName: "Zhivago", images: image ? [{ url: image }] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title: shareTitle, description, images: image ? [image] : undefined },
  };
}

const CATEGORIES: Category[] = ["aluguel", "venda", "temporada"];
const TYPES: ListingType[] = ["casa", "apartamento"];

/**
 * Página pública da vitrine. O catálogo usa a mesma busca do /imoveis (filtros, ordem e paginação no
 * banco), restrita aos anúncios públicos da imobiliária; os filtros ficam na URL desta página.
 */
export async function ShowcasePublicPage({ view, basePath, searchParams }: { view: View; basePath: string; searchParams: RawParams }) {
  const params: Record<string, string | undefined> = {};
  for (const key of SEARCH_PARAMS) {
    const value = searchParams[key];
    params[key] = Array.isArray(value) ? value[0] : value;
  }
  const org = view.organization;
  const origin = await siteOrigin();
  const shareUrl = origin ? showcaseUrl(origin, view.canonicalPath ?? basePath) : undefined;

  // Quem pode editar vê o atalho para o painel (o servidor confere de novo ao salvar).
  const token = await getToken();
  const membership = token ? await getMyOrganization(token).catch(() => null) : null;
  const canEdit = !!membership && membership.organization.id === org.id && ["OWNER", "ADMIN"].includes(membership.role);

  let catalog = null;
  if (view.blocks.some((block) => block.type === "catalog")) {
    const result = searchCatalog(params, { imobiliaria: org.id }).then(
      ({ listings, ...search }) => ({ listings, loadError: false, search }),
      () => ({ listings: [], loadError: true }),
    );
    const available = (Object.entries(view.inventory.modalities) as [Exclude<Category, "todos">, number][]).filter(([, count]) => count > 0).map(([key]) => key);
    const initialCategory = CATEGORIES.includes(params.categoria as Category) ? (params.categoria as Category) : "todos";
    catalog = (
      <StreamingListingsExplorer
        result={result}
        regions={[]}
        showcase
        showcaseLayout={view.theme.catalogLayout}
        basePath={basePath}
        availableCategories={available}
        initialQuery={params.q ?? ""}
        initialType={TYPES.includes(params.tipo as ListingType) ? (params.tipo as ListingType) : null}
        initialCategory={initialCategory}
        initialMinPrice={initialCategory === "todos" ? "" : params.precoMin?.match(/^\d{1,10}$/)?.[0] ?? ""}
        initialMaxPrice={initialCategory === "todos" ? "" : params.precoMax?.match(/^\d{1,10}$/)?.[0] ?? ""}
      />
    );
  }

  return (
    <div className={`${styles.themed} ${FONTS[view.theme.font].className}`} style={themeStyle(view.theme)}>
    <main className={styles.main}>
      <nav aria-label="Navegação estrutural" className={styles.breadcrumb}>
        <Link href="/">Início</Link><span aria-hidden="true">/</span><Link href="/imoveis">Imóveis</Link><span aria-hidden="true">/</span><span aria-current="page">{org.name}</span>
      </nav>
      <ShowcaseView view={view} catalog={catalog} basePath={basePath} shareUrl={shareUrl} editHref={canEdit ? "/empresa/vitrine" : null} />
      <ShowcaseViewTracker organizationId={org.id} />
    </main>
    </div>
  );
}
