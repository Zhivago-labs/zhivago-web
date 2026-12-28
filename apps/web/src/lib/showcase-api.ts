import type { Listing } from "@zhivago/shared";
import { getApiUrl } from "@/lib/api";

/**
 * Vitrine personalizável (Minha vitrine). O servidor monta a página a partir da configuração
 * publicada (ou da padrão) e dos dados ao vivo; o site só exibe. Mesmo formato na página pública e
 * na prévia do painel (que usa o rascunho).
 */

export type SectionType = "hero" | "featured" | "catalog" | "about" | "team" | "contact";
export type PrimaryAction = "listings" | "whatsapp";

export type CoverKind = "image" | "carousel" | "video";
export type ListingLayout = "grid" | "list" | "carousel";
export type ShowcaseFont = "padrao" | "elegante" | "classica" | "moderna";
export type TemplateKey = "classico" | "alto-padrao" | "minimalista" | "lancamentos";
export type ThemeColor = "primary" | "secondary" | "background" | "text";

export interface ThemeLayout {
  font: ShowcaseFont;
  logoSize: "small" | "medium" | "large";
  titleAlign: "left" | "center";
  coverHeight: "low" | "medium" | "high";
  featuredLayout: ListingLayout;
  catalogLayout: ListingLayout;
}
/** Tema gravado: cor `null` = a do template. */
export interface ShowcaseTheme extends ThemeLayout, Record<ThemeColor, string | null> { template: TemplateKey }
/** Tema pronto para exibir. */
export interface ResolvedTheme extends ThemeLayout, Record<ThemeColor, string> { template: TemplateKey }
/** Vem da API: os templates só são definidos no servidor. */
export interface ShowcaseTemplate { key: TemplateKey; name: string; description: string; colors: Record<ThemeColor, string>; layout: ThemeLayout }

export const MAX_COVER_SLIDES = 4;

export function resolveTheme(theme: ShowcaseTheme, templates: ShowcaseTemplate[]): ResolvedTheme {
  const colors = (templates.find((t) => t.key === theme.template) ?? templates[0]!).colors;
  return { ...theme, primary: theme.primary ?? colors.primary, secondary: theme.secondary ?? colors.secondary, background: theme.background ?? colors.background, text: theme.text ?? colors.text };
}

export type SocialNetwork = "instagram" | "facebook" | "youtube" | "tiktok" | "linkedin";
export type GalleryItem = { kind: "image"; url: string; caption: string } | { kind: "youtube"; youtubeId: string; caption: string };
export type BannerTarget = "none" | "catalog" | "whatsapp" | "contact" | "form" | "url";

/** Conteúdo editável de cada bloco adicionado pela imobiliária (o servidor valida campo a campo). */
export interface BlockData {
  banner: { title: string; text: string; imageUrl: string | null; ctaLabel: string; ctaTarget: BannerTarget; ctaUrl: string | null };
  collection: {
    title: string; source: "filter" | "manual"; modality: "venda" | "aluguel" | "temporada" | null; propertyType: "casa" | "apartamento" | null;
    city: string | null; district: string | null; listingIds: string[]; layout: ListingLayout;
  };
  gallery: { title: string; items: GalleryItem[] };
  differentials: { title: string; text: string; items: { title: string; text: string }[] };
  testimonials: { title: string; showReviews: boolean; items: { author: string; text: string }[] };
  faq: { title: string; items: { question: string; answer: string }[] };
  map: { title: string; address: string | null };
  social: { title: string; links: Record<SocialNetwork, string | null> };
  form: { title: string; text: string };
}
export type BlockType = keyof BlockData;
export type ContentBlock = { [T in BlockType]: { id: string; type: T; visible: boolean; data: BlockData[T] } }[BlockType];
export type ConfigSection = { id: string; type: SectionType; visible: boolean } | ContentBlock;

type Review = { id: string; rating: number; comment: string | null; createdAt: string; author: string; listing: { id: string; name: string } };
/** Bloco pronto para exibir: o servidor já tirou o que está oculto ou vazio. */
export type ViewBlock = { id: string } & (
  | { type: SectionType }
  | { type: "banner"; title: string; text: string; imageUrl: string | null; cta: { label: string; target: Exclude<BannerTarget, "none">; url: string | null } | null }
  | { type: "collection"; title: string; layout: ListingLayout; listings: Listing[] }
  | { type: "gallery"; title: string; items: GalleryItem[] }
  | { type: "differentials"; title: string; text: string; items: { title: string; text: string }[] }
  | { type: "testimonials"; title: string; reviews: Review[]; items: { author: string; text: string }[] }
  | { type: "faq"; title: string; items: { question: string; answer: string }[] }
  | { type: "map"; title: string; address: string }
  | { type: "social"; title: string; links: { network: SocialNetwork; url: string }[] }
  | { type: "form"; title: string; text: string; consent: string }
);
export interface ShowcaseSeo { title: string | null; description: string | null; imageUrl: string | null }
export interface ShowcaseCampaign { code: string; name: string; views: number; whatsappClicks: number; forms: number }

export const MAX_SECTIONS = 24;
export const isCoreSection = (type: string): type is SectionType => type in SECTION_LABELS;

export interface ShowcaseConfig {
  schemaVersion: 2;
  appearance: {
    title: string | null;
    subtitle: string | null;
    ctaLabel: string | null;
    primaryAction: PrimaryAction;
    coverKind: CoverKind;
    /** Também é a primeira imagem do carrossel e a imagem de espera do vídeo. */
    coverUrl: string | null;
    coverMobileUrl: string | null;
    coverSlides: string[];
    coverYoutubeId: string | null;
    coverFocusX: number;
    coverFocusY: number;
    coverText: boolean;
    /** Nome do responsável no topo da página. */
    showResponsible: boolean;
  };
  theme: ShowcaseTheme;
  sections: ConfigSection[];
  seo: ShowcaseSeo;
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
    ctaLabel: string | null;
    primaryAction: "listings" | "whatsapp" | "contact" | null;
    coverKind: CoverKind;
    coverUrl: string | null;
    coverMobileUrl: string | null;
    coverSlides: string[];
    coverYoutubeId: string | null;
    coverFocusX: number;
    coverFocusY: number;
    coverText: boolean;
  };
  theme: ResolvedTheme;
  blocks: ViewBlock[];
  /** Prévia borrada (data URI) por URL de capa, banner e galeria. Ausente em API antiga. */
  previews?: Record<string, string>;
  seo: ShowcaseSeo;
  featured: Listing[];
  team: { name: string; avatar: string | null; role: string | null }[];
  areas: string[];
  contact: { whatsapp: string | null; phone: string | null; email: string | null; businessHours: string | null; location: string | null };
  inventory: { total: number; modalities: { venda: number; aluguel: number; temporada: number } };
  reviews: Review[];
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
  templates: ShowcaseTemplate[];
  organization: {
    id: string; name: string; logo: string | null; description: string | null; publicLocation: string | null;
    phone: string | null; email: string | null; whatsapp: string | null; businessHours: string | null; coverUrl: string | null;
    /** Vem mesmo quando está oculto na página. */
    responsible: { name: string; avatar: string | null } | null;
  };
  options: {
    cities: string[];
    districts: string[];
    listings: { id: string; name: string; available: boolean }[];
    members: { id: string; name: string; avatar: string | null; role: string }[];
  };
  versions: { id: string; publishedAt: string; author: string | null; current: boolean }[];
  campaigns: ShowcaseCampaign[];
  preview: EditorPreview;
}
export type EditorPreview = ShowcaseView & { warnings: { code: string; message: string }[]; featuredUnavailableIds: string[] };

export interface ShowcaseStats {
  days: number;
  showcase: { measuredSince: string | null; views: number | null; whatsappClicks: number | null; forms: number; series: { day: string; views: number; whatsappClicks: number }[] };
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

export const BLOCK_LABELS: Record<SectionType | BlockType, string> = {
  ...SECTION_LABELS,
  banner: "Banner promocional",
  collection: "Coleção de imóveis",
  gallery: "Galeria",
  differentials: "Diferenciais",
  testimonials: "Depoimentos",
  faq: "Perguntas frequentes",
  map: "Mapa",
  social: "Redes sociais",
  form: "Encontre meu imóvel",
};

/** Link rastreável: a mesma página, com o código da campanha. */
export const CAMPAIGN_PARAM = "campanha";
/**
 * Endereço público da vitrine. É o ÚNICO lugar que junta domínio e caminho: quando houver domínio
 * próprio, basta a API informar o domínio da empresa aqui.
 */
export function showcaseUrl(origin: string, path: string, campaign?: string): string {
  return origin + path + (campaign ? `?${CAMPAIGN_PARAM}=${encodeURIComponent(campaign)}` : "");
}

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

/** Código do vídeo a partir do link colado (youtube.com, youtu.be, Shorts, incorporado) ou null. */
export function youtubeId(value: string): string | null {
  const text = value.trim();
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  const id = host === "youtu.be" ? parts[0]
    : host === "youtube.com" || host === "youtube-nocookie.com" ? (["shorts", "embed", "live"].includes(parts[0] ?? "") ? parts[1] : url.searchParams.get("v"))
    : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
