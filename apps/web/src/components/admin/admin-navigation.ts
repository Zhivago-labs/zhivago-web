import {
  Bell, Building2, Calendar, ChatBubble, FileClock, Handshake, LayoutDashboard, ShieldCheck, Star, Users, Wallet,
} from "@/components/icons";

export const adminViews = {
  stats: { label: "Visão geral", icon: LayoutDashboard, description: "Acompanhe os indicadores e as pendências da plataforma." },
  moderation: { label: "Anúncios", icon: ShieldCheck, description: "Revise os imóveis cadastrados e gerencie o que aparece no catálogo." },
  messages: { label: "Conversas", icon: ChatBubble, description: "Acompanhe as conversas denunciadas pelos usuários e registre a análise de cada denúncia." },
  users: { label: "Usuários", icon: Users, description: "Consulte contas, gerencie acessos e acompanhe a situação dos usuários." },
  agencies: { label: "Imobiliárias", icon: Building2, description: "Verifique os dados de corretores independentes e organizações." },
  bookings: { label: "Reservas", icon: Calendar, description: "Consulte os períodos de hospedagem e acompanhe a situação das reservas." },
  offers: { label: "Propostas", icon: Handshake, description: "Acompanhe os valores e o andamento das propostas enviadas." },
  reviews: { label: "Avaliações", icon: Star, description: "Consulte as notas e modere as avaliações publicadas." },
  revenue: { label: "Financeiro", icon: Wallet, description: "Valores acordados e fechamentos registrados nos últimos seis meses — não é receita da plataforma." },
  communications: { label: "Comunicados", icon: Bell, description: "Escreva e envie notificações para as contas da plataforma." },
  logs: { label: "Auditoria", icon: FileClock, description: "Consulte o histórico de ações administrativas e suas justificativas." },
} as const;

export type AdminView = keyof typeof adminViews;
export type AdminQuery = Record<string, string | number | undefined>;

export function adminHref(view: AdminView, query: AdminQuery = {}) {
  const params = new URLSearchParams();
  if (view !== "stats") params.set("view", view);
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== "" && !(name === "page" && value === 1)) {
      params.set(name, String(value));
    }
  }
  const search = params.toString();
  return search ? `/admin?${search}` : "/admin";
}

export function initials(name: string) {
  return name.trim().split(/\s+/u).filter(Boolean).map((part) => Array.from(part)[0])
    .filter(Boolean).slice(0, 2).join("").toLocaleUpperCase("pt-BR") || "A";
}
