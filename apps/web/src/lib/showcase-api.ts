import type { Listing } from "@zhivago/shared";
import { getApiUrl } from "@/lib/api";

/**
 * Vitrine personalizável (Minha vitrine). O servidor monta a página a partir da configuração
 * publicada (ou da padrão) e dos dados ao vivo; o site só exibe. Mesmo formato na página pública e
 * na prévia do painel (que usa o rascunho).
 */

export type SectionType = "hero" | "featured" | "catalog" | "about" | "team" | "contact";
export type PrimaryAction = "listings" | "whatsapp";

export interface ShowcaseConfig {
  schemaVersion: 1;
  appearance: {
    title: string | null;
    subtitle: string | null;
    accentColor: string | null;
    ctaLabel: string | null;
    primaryAction: PrimaryAction;
    coverUrl: string | null;
    coverMobileUrl: string | null;
    coverFocusX: number;
    coverFocusY: number;
    coverText: boolean;
    /** Nome do responsável no topo da página. */
    showResponsible: boolean;
  };
  sections: { type: SectionType; visible: boolean }[];
  featuredListingIds: string[];
  teamMemberIds: string[];
  areas: string[];
}

export interface ShowcaseView {
  organization: {
    id: string;
    name: string;
    logo: string | null;
    verified: boolean;
    since: string;
    description: string | null;
    responsible: { name: string; avatar: string | null } | null;
  };
  slug: string | null;
  canonicalPath: string | null;
  isDefault: boolean;
  appearance: {
    title: string;
    subtitle: string | null;
    accentColor: string | null;
    ctaLabel: string | null;
    primaryAction: "listings" | "whatsapp" | "contact" | null;
    coverUrl: string | null;
    coverMobileUrl: string | null;
    coverFocusX: number;
    coverFocusY: number;
    coverText: boolean;
  };
  sections: SectionType[];
  featured: Listing[];
  team: { name: string; avatar: string | null; role: string | null }[];
  areas: string[];
  contact: { whatsapp: string | null; phone: string | null; email: string | null; businessHours: string | null; location: string | null };
  inventory: { total: number; modalities: { venda: number; aluguel: number; temporada: number } };
  reviews: { id: string; rating: number; comment: string | null; createdAt: string; author: string; listing: { id: string; name: string } }[];
}

export type EditorState = "NEVER_SAVED" | "DRAFT_NEVER_PUBLISHED" | "DRAFT_SAVED" | "PUBLISHED";

export interface ShowcaseEditorData {
  state: EditorState;
  draft: ShowcaseConfig;
  draftVersion: number;
  draftUpdatedAt: string | null;
  published: boolean;
  publishedAt: string | null;
  slug: string | null;
  slugLocked: boolean;
  fallbackPath: string | null;
  defaults: ShowcaseConfig;
  organization: {
    id: string; name: string; logo: string | null; description: string | null; publicLocation: string | null;
    phone: string | null; email: string | null; whatsapp: string | null; businessHours: string | null; coverUrl: string | null;
    /** Vem mesmo quando está oculto na página. */
    responsible: { name: string; avatar: string | null } | null;
  };
  options: {
    listings: { id: string; name: string; available: boolean }[];
    members: { id: string; name: string; avatar: string | null; role: string }[];
  };
  preview: ShowcaseView & { warnings: { code: string; message: string }[]; featuredUnavailableIds: string[] };
}

export interface ShowcaseStats {
  days: number;
  showcase: { measuredSince: string | null; views: number | null; whatsappClicks: number | null; series: { day: string; views: number; whatsappClicks: number }[] };
  company: { interestFormsGenerated: number; interestFormsReceived: number; interestFormsPending: number; chatLeads: number };
}

export const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Apresentação",
  featured: "Destaques",
  catalog: "Catálogo",
  about: "Sobre",
  team: "Equipe",
  contact: "Contato",
};

async function publicShowcase(path: string): Promise<ShowcaseView | null> {
  const res = await fetch(`${getApiUrl()}${path}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Falha ao carregar a vitrine (${res.status})`);
  return res.json();
}

/** Endereço curto /i/{slug} — só vitrine publicada. */
export function getShowcaseBySlug(slug: string) {
  return publicShowcase(`/public/showcases/${encodeURIComponent(slug)}`);
}

/** Link antigo /imobiliaria/{id}: vitrine da imobiliária em que esse integrante está ativo. */
export function getShowcaseByUser(userId: string) {
  return publicShowcase(`/public/showcases/by-user/${encodeURIComponent(userId)}`);
}

/** Mesma regra do servidor: letras sem acento, números e hífens. */
export function normalizeSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Texto sobre a cor de destaque: branco ou preto, o que tiver mais contraste (sempre ≥ 4,5:1). */
export function accentTextColor(accent: string): string {
  return contrastRatio(accent, "#ffffff") >= contrastRatio(accent, "#000000") ? "#ffffff" : "#000000";
}
