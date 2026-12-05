import type { Listing } from "@zhivago/shared";

type AdvertiserFields = Pick<Listing, "organizationId"> & {
  organization?: { name: string } | null;
  owner?: { accountType?: string | null; companyName?: string | null; name: string } | null;
};

/**
 * Regra única de "anunciado por imobiliária" — o cartão e o filtro "Imobiliária" do catálogo
 * precisam concordar. Vale a organização vinculada ou, em anúncios antigos sem organização, a
 * conta do anunciante do tipo imobiliária.
 */
export function isAgencyListing(listing: AdvertiserFields): boolean {
  return !!listing.organizationId || !!listing.organization || listing.owner?.accountType === "AGENCY";
}

/** Nome mostrado como anunciante no cartão. */
export function advertiserName(listing: AdvertiserFields): string {
  if (listing.organization?.name) return listing.organization.name;
  if (listing.owner?.accountType === "AGENCY") return listing.owner.companyName || listing.owner.name;
  return "Direto com o proprietário";
}

/** Texto para busca: minúsculo e sem acentos ("São Paulo" e "sao paulo" se encontram). */
export function searchText(value: string | null | undefined): string {
  return (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
