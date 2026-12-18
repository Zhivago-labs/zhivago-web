import type { Metadata } from "next";
import type { ListingType } from "@zhivago/shared";
import { getSessionUser } from "@/lib/session";
import { getCatalogRegions, searchCatalog, SEARCH_PARAMS } from "@/lib/catalog";
import type { Category } from "@/components/ListingsExplorer";
import { StreamingListingsExplorer } from "@/components/StreamingListingsExplorer";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Explorar imóveis" };

const LISTING_TYPES: ListingType[] = ["casa", "apartamento"];

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const CATEGORIES: Category[] = ["aluguel", "venda", "temporada"];

/** Só aceita inteiros positivos — o resto é ignorado em vez de quebrar o filtro. */
function parsePrice(value?: string): string {
  return value && /^\d{1,10}$/.test(value) ? value : "";
}

export default async function ImoveisPage({ searchParams }: Props) {
  const userPromise = getSessionUser();
  const raw = await searchParams;
  const params: Record<string, string | undefined> = {};
  for (const key of SEARCH_PARAMS) {
    const value = raw[key];
    params[key] = Array.isArray(value) ? value[0] : value;
  }

  // Os filtros da URL (inclusive os da busca da home) inicializam a tela; a busca em si é feita
  // na API — filtros, ordem e paginação no banco, só a página atual vem para cá.
  const { q, tipo, categoria, precoMin, precoMax } = params;
  const initialType = LISTING_TYPES.includes(tipo as ListingType) ? (tipo as ListingType) : null;
  const initialCategory = CATEGORIES.includes(categoria as Category) ? (categoria as Category) : "todos";

  const result = searchCatalog(params).then(
    ({ listings, ...search }) => ({ listings, loadError: false, search }),
    () => ({ listings: [], loadError: true }),
  );
  // Sugestões de localização (bairro, cidade - UF), sem baixar o catálogo.
  const [user, regions] = await Promise.all([
    userPromise,
    getCatalogRegions().then((r) => r.regions, () => []),
  ]);

  return (
    <main className={styles.main}>
      {/* O título (h1) fica no topo dos resultados e descreve a busca atual. */}
      <StreamingListingsExplorer
        result={result}
        regions={regions}
        isAdmin={user?.role === "ADMIN"}
        initialQuery={q ?? ""}
        initialType={initialType}
        initialCategory={initialCategory}
        initialMinPrice={initialCategory === "todos" ? "" : parsePrice(precoMin)}
        initialMaxPrice={initialCategory === "todos" ? "" : parsePrice(precoMax)}
      />
    </main>
  );
}
