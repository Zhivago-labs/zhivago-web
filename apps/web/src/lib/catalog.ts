import type { Listing } from "@zhivago/shared";
import { getApiUrl } from "@/lib/api";
import { getPublicApiUrl } from "@/lib/public-api";

/**
 * Busca do catálogo feita no servidor (API `GET /catalog/search`): filtros, ordem e paginação no
 * banco. A modalidade vem antes do preço: sem ela, faixa e ordem por preço são ignoradas.
 */

export type PriceUnit = "total" | "mês" | "noite";

/** Total de uma estadia de temporada quando a busca tem datas. */
export interface CatalogStay {
  nights: number;
  checkIn: string;
  checkOut: string;
  subtotal: number;
  cleaningFee: number;
  total: number;
}

export type CatalogListing = Listing & { priceUnit?: PriceUnit; stay?: CatalogStay };

export interface CatalogSearchResult {
  listings: CatalogListing[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  modality: "venda" | "aluguel" | "temporada" | null;
  priceUnit: PriceUnit | null;
  stay: { nights: number; checkIn: string; checkOut: string } | null;
  ignored: { field: string; reason: string }[];
}

export interface CatalogRegions {
  regions: { label: string; count: number }[];
  cities: { label: string; query: string; count: number }[];
}

export interface CatalogHome {
  featured: CatalogListing[];
  modalities: { modality: "venda" | "aluguel" | "temporada"; operationType: Listing["operationType"]; count: number; image: string | null }[];
  cities: { label: string; query: string; count: number; image: string | null }[];
  suggestions: string[];
  total: number;
}

/** Parâmetros da URL do /imoveis que a API entende (os mesmos nomes, para o link ser compartilhável). */
export const SEARCH_PARAMS = ["q", "tipo", "categoria", "precoMin", "precoMax", "quartos", "banheiros", "vagas", "comodidades", "anunciante", "ordem", "pagina", "entrada", "saida"] as const;

export async function searchCatalog(params: Record<string, string | undefined>, scope?: { imobiliaria: string }): Promise<CatalogSearchResult> {
  const query = new URLSearchParams();
  for (const key of SEARCH_PARAMS) {
    const value = params[key];
    if (value) query.set(key, value);
  }
  // Vitrine: o escopo vem do servidor do site (a organização da página), nunca da URL do visitante.
  if (scope) query.set("imobiliaria", scope.imobiliaria);
  const res = await fetch(`${getApiUrl()}/catalog/search?${query}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Falha ao buscar imóveis (${res.status})`);
  return res.json();
}

export async function getCatalogRegions(): Promise<CatalogRegions> {
  const res = await fetch(`${getApiUrl()}/catalog/regions`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Falha ao buscar regiões (${res.status})`);
  return res.json();
}

export async function getCatalogHome(): Promise<CatalogHome> {
  const res = await fetch(`${getApiUrl()}/catalog/home`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Falha ao carregar a página inicial (${res.status})`);
  return res.json();
}

/** No navegador: anúncios públicos por id (vistos recentemente, favoritos), em lotes de 60. */
export async function fetchCatalogByIds(ids: string[], signal?: AbortSignal): Promise<CatalogListing[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 60) chunks.push(ids.slice(i, i + 60));
  const pages = await Promise.all(chunks.map(async (chunk) => {
    const res = await fetch(`${getPublicApiUrl()}/catalog/search?ids=${chunk.map(encodeURIComponent).join(",")}`, { signal });
    if (!res.ok) throw new Error(`Falha ao buscar imóveis (${res.status})`);
    return ((await res.json()) as { listings: CatalogListing[] }).listings;
  }));
  return pages.flat();
}
