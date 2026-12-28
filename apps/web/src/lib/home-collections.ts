import { getApiUrl } from "@/lib/api";
import type { CatalogListing } from "@/lib/catalog";

/**
 * Coleções da home. Só entram buscas que o /imoveis sabe fazer: "quintal" é texto livre e
 * "mobiliado" não é filtro do catálogo, então não há como montar essas duas hoje.
 */
const COLLECTIONS: { title: string; filters: Record<string, string> }[] = [
  { title: "Casas com piscina", filters: { tipo: "casa", comodidades: "piscina" } },
  { title: "Para ficar por temporada", filters: { categoria: "temporada" } },
  { title: "Onde o pet é bem-vindo", filters: { comodidades: "pet_friendly" } },
  { title: "Apartamentos para alugar", filters: { tipo: "apartamento", categoria: "aluguel" } },
  { title: "Casas à venda", filters: { tipo: "casa", categoria: "venda" } },
];
const MAX_COLLECTIONS = 4;

export interface HomeCollection { title: string; href: string; count: number; image: { url: string; blur?: string | null } }

/** Contagem e foto de cada coleção; as vazias (ou que falharem) ficam de fora. */
export async function getHomeCollections(): Promise<HomeCollection[]> {
  const results = await Promise.all(COLLECTIONS.map(async ({ title, filters }) => {
    const query = new URLSearchParams(filters);
    try {
      // Guardado por 5 min: são buscas iguais para todo mundo, sem pesar na API a cada visita.
      const res = await fetch(`${getApiUrl()}/catalog/search?${query}&porPagina=6`, { next: { revalidate: 300 } });
      if (!res.ok) return null;
      const { total, listings } = (await res.json()) as { total: number; listings: CatalogListing[] };
      return { title, href: `/imoveis?${query}`, count: total, images: listings.flatMap((l) => l.images?.[0] ?? []) };
    } catch {
      return null;
    }
  }));

  // O mesmo imóvel pode liderar duas coleções: cada uma fica com a primeira foto ainda não usada.
  const used = new Set<string>();
  return results
    .filter((r) => r !== null && r.count > 0 && r.images.length > 0)
    .slice(0, MAX_COLLECTIONS)
    .map((r) => {
      const { images, ...collection } = r!;
      const image = images.find((photo) => !used.has(photo.url)) ?? images[0]!;
      used.add(image.url);
      return { ...collection, image };
    });
}
