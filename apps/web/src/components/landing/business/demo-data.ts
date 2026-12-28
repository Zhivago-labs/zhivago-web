import type { ShowcaseTemplate } from "@/lib/showcase-api";

/**
 * Dados de exemplo das demonstrações de /para-imobiliarias. Nada aqui vem de clientes. O mesmo
 * imóvel (Casa com piscina) aparece no funil, na conversa e na vitrine para dar continuidade.
 */
export const DEMO_AGENCY = "Imobiliária Horizonte";

const photo = (name: string) => `/images/landing/${name}.jpg`;
export const DEMO_LISTINGS = {
  piscina: { name: "Casa com piscina", image: photo("casa-piscina") },
  jardim: { name: "Casa com jardim", image: photo("casa-jardim") },
  sala: { name: "Casa de pé-direito duplo", image: photo("casa-sala") },
  amarela: { name: "Casa na vila", image: photo("casa-amarela") },
} as const;
export type DemoListing = keyof typeof DEMO_LISTINGS;

export type Sla = "ok" | "warn" | "late";
export const SLA_LABEL: Record<Sla, string> = { ok: "No prazo", warn: "Em risco", late: "Atrasado" };

export interface DemoLead { name: string; listing: DemoListing; stage: number; sla: Sla; broker: string }
export const STAGES = ["Novo", "Contatado", "Visita agendada", "Proposta"];
export const LEADS: DemoLead[] = [
  { name: "Mariana Silva", listing: "piscina", stage: 0, sla: "ok", broker: "Luciana" },
  { name: "Rafael Costa", listing: "jardim", stage: 1, sla: "warn", broker: "André" },
  { name: "Carla Mendes", listing: "sala", stage: 2, sla: "ok", broker: "Luciana" },
  { name: "Paulo Dias", listing: "amarela", stage: 3, sla: "ok", broker: "André" },
];

/** Cópia dos quatro templates que o servidor oferece no editor (hotelapp: server/src/lib/showcase.ts). */
export const TEMPLATES: ShowcaseTemplate[] = [
  { key: "classico", name: "Clássico", description: "Claro e direto, no estilo do Zhivago.",
    colors: { primary: "#e61e4d", secondary: "#64748b", background: "#f8fafc", text: "#0f172a" },
    layout: { font: "padrao", logoSize: "medium", titleAlign: "left", coverHeight: "medium", featuredLayout: "grid", catalogLayout: "grid" } },
  { key: "alto-padrao", name: "Alto Padrão", description: "Fundo escuro, dourado e títulos elegantes.",
    colors: { primary: "#c9a45c", secondary: "#8f7a52", background: "#14120f", text: "#f5efe6" },
    layout: { font: "elegante", logoSize: "large", titleAlign: "center", coverHeight: "high", featuredLayout: "list", catalogLayout: "grid" } },
  { key: "minimalista", name: "Minimalista", description: "Branco, preto e bastante respiro.",
    colors: { primary: "#111111", secondary: "#9ca3af", background: "#ffffff", text: "#111111" },
    layout: { font: "moderna", logoSize: "small", titleAlign: "left", coverHeight: "low", featuredLayout: "grid", catalogLayout: "list" } },
  { key: "lancamentos", name: "Lançamentos", description: "Cores vivas e destaques em carrossel.",
    colors: { primary: "#1d4ed8", secondary: "#f59e0b", background: "#ffffff", text: "#101828" },
    layout: { font: "moderna", logoSize: "medium", titleAlign: "center", coverHeight: "high", featuredLayout: "carousel", catalogLayout: "grid" } },
];
