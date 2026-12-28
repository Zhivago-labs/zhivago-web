import type { AccountType, Listing } from "@zhivago/shared";
import { CONTRACT_MODALITIES } from "./contract";

export function getApiUrl(): string {
  return process.env.API_URL ?? "http://localhost:3333";
}

export async function getListings(): Promise<Listing[]> {
  const res = await fetch(`${getApiUrl()}/listings`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Falha ao buscar imóveis (${res.status})`);
  return res.json();
}

/**
 * Imóveis semelhantes calculados no backend (seção 94/95 da spec) — prioriza mesmo empreendimento,
 * bairro, cidade e faixa de preço, e nunca sugere modalidade comercial incompatível. Substitui o
 * antigo cálculo client-side que trazia a listagem inteira e filtrava só por category/type/preço.
 */
export async function getSimilarListings(id: string, scope?: "imobiliaria"): Promise<Listing[]> {
  // scope "imobiliaria": só do mesmo anunciante (o servidor deriva do próprio anúncio).
  const res = await fetch(`${getApiUrl()}/listings/${id}/similar${scope ? `?escopo=${scope}` : ""}`, { cache: "no-store" });
  if (!res.ok) return [];
  return res.json();
}

export interface AgencyProfileUser {
  logoUrl: string | null;
  coverUrl: string | null;
  publicDescription: string | null;
  publicLocation: string | null;
  publicPhone: string | null;
  publicEmail: string | null;
  id: string;
  name: string;
  avatar: string | null;
  phone: string | null;
  createdAt: string;
  accountType: AccountType;
  companyName: string | null;
  creci: string | null;
  verified: boolean;
}

export interface AgencyProfileReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  user: { name: string; avatar: string | null };
  listing: { id: string; name: string };
}

export interface AgencyProfile {
  user: AgencyProfileUser;
  // Presente quando o usuário do perfil pertence a uma organização (B2B) — nesse caso o portfólio
  // exibido já é o da organização inteira, não só o que esse membro criou.
  organization: {
    id: string; name: string; logo: string | null; verified: boolean;
    coverUrl: string | null; description: string | null; publicLocation: string | null;
    phone: string | null; email: string | null; createdAt: string;
    whatsapp: string | null; businessHours: string | null;
    members: { role: string; user: { id: string; name: string; avatar: string | null } }[];
  } | null;
  listings: Listing[];
  reviews: AgencyProfileReview[];
  /** Prévia borrada (data URI) da capa. */
  coverBlur?: string | null;
}

/** `personal`: só a pessoa e os imóveis dela, mesmo que faça parte de uma imobiliária. */
export async function getAgencyProfile(id: string, personal = false): Promise<AgencyProfile | null> {
  const res = await fetch(`${getApiUrl()}/users/${id}${personal ? "?context=personal" : ""}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Falha ao buscar perfil (${res.status})`);
  return res.json();
}

/**
 * `token` é opcional (visitante anônimo vendo um anúncio público não tem um) — mas sem ele o
 * backend nunca reconhece o dono, então rascunho/pendente sempre 404 mesmo pro próprio dono
 * (`getListingById` só libera status não-público pra quem autentica como dono/admin). A tela de
 * edição SEMPRE precisa passar o token; a página pública de detalhe pode continuar sem.
 */
export async function getListing(id: string, token?: string): Promise<Listing | null> {
  const res = await fetch(`${getApiUrl()}/listings/${id}`, {
    cache: "no-store",
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Falha ao buscar imóvel (${res.status})`);
  return res.json();
}

export const OPERATION_NAMES: Record<string, string> = Object.fromEntries(CONTRACT_MODALITIES.map((m) => [m.operationType, m.label]));
