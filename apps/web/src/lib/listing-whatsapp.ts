/**
 * Botão "WhatsApp" do anúncio. Anúncio de imobiliária não tem `owner` (fica null): o destino é o
 * WhatsApp comercial da vitrine (Configurações › Imobiliária). Anúncio de pessoa física continua
 * indo para o telefone do anunciante. A mensagem leva o título e o link do anúncio, para o corretor
 * saber na hora de qual imóvel o cliente está falando.
 */
type ListingForWhatsApp = {
  name: string;
  owner?: { name: string; phone?: string | null } | null;
  organization?: { name: string; whatsapp?: string | null } | null;
};

/** Dígitos para o wa.me: com DDD e código do país (acrescenta 55 a números nacionais). */
export function waNumber(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 13) return null;
  return digits.length <= 11 ? `55${digits}` : digits;
}

/** "5531988887777" → "(31) 98888-7777". */
export function formatBrPhone(number: string): string {
  const local = number.startsWith("55") && number.length >= 12 ? number.slice(2) : number;
  const ddd = local.slice(0, 2);
  const rest = local.slice(2);
  return `(${ddd}) ${rest.slice(0, rest.length - 4)}-${rest.slice(-4)}`;
}

export function listingWhatsApp(listing: ListingForWhatsApp, pageUrl: string | null): { href: string; display: string } | null {
  const fromOrganization = listing.organization ? waNumber(listing.organization.whatsapp) : null;
  const number = fromOrganization ?? (listing.organization ? null : waNumber(listing.owner?.phone));
  if (!number) return null;
  const greeting = fromOrganization ? `Olá, ${listing.organization!.name}!` : `Olá, ${listing.owner!.name}!`;
  const message = `${greeting} Tenho interesse no imóvel "${listing.name}"${pageUrl ? `: ${pageUrl}` : "."}`;
  return { href: `https://wa.me/${number}?text=${encodeURIComponent(message)}`, display: formatBrPhone(number) };
}
