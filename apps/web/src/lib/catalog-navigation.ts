import { safeRedirectTarget } from "./safe-redirect";

export const catalogFilters = ["q", "tipo", "categoria", "precoMin", "precoMax", "quartos", "banheiros", "vagas", "comodidades", "anunciante", "ordem", "pagina", "entrada", "saida"] as const;

/** Páginas de busca para onde o anúncio pode voltar: o catálogo geral e a vitrine de uma imobiliária. */
const SEARCH_PAGES = /^\/(?:imoveis|i\/[a-z0-9]+(?:-[a-z0-9]+)*|imobiliaria\/[\w-]{1,64})$/;

export function catalogReturn(value: unknown): string {
  const url = new URL(safeRedirectTarget(value, "/imoveis"), "https://zhivago.invalid");
  if (!SEARCH_PAGES.test(url.pathname)) return "/imoveis";
  const filters = new URLSearchParams();
  for (const name of catalogFilters) {
    const term = url.searchParams.get(name);
    if (term) filters.set(name, term);
  }
  const anchor = /^#(?:imovel|recente)-[\w-]+$/.test(url.hash) || /^#(?:destaques|imoveis)$/.test(url.hash) ? url.hash : "";
  return url.pathname + (filters.size ? "?" + filters : "") + anchor;
}

/** O retorno aponta para a vitrine de uma imobiliária (e não para o catálogo geral)? */
export function isShowcaseReturn(path: string): boolean {
  return path.startsWith("/i/") || path.startsWith("/imobiliaria/");
}

export function listingHref(id: string, returnTo?: string) {
  const path = "/imovel/" + encodeURIComponent(id);
  return returnTo ? path + "?" + new URLSearchParams({ retorno: returnTo }) : path;
}

export function rememberCatalogCard(id: string) {
  if (window.location.pathname !== "/imoveis") return;
  const url = new URL(window.location.href);
  url.hash = id;
  window.history.replaceState(window.history.state, "", url);
}
