import { getApiUrl } from "@/lib/api";
import type { ListingImage } from "@zhivago/shared";
import type { Profile } from "@/lib/profile";

export interface OwnedListing {
  operationType?: "SALE" | "MONTHLY_RENT" | "DAILY_RENT";
  organizationId?: string | null;
  agentId?: string | null;
  agent?: { id: string; name: string; email?: string; avatar?: string | null } | null;
  id: string;
  name: string;
  description: string | null;
  price: number;
  originalPrice?: number | null;
  type: string;
  category: string;
  billingCycle: string | null;
  images: ListingImage[];
  location: string;
  bedrooms: number;
  bathrooms: number;
  parking: number;
  amenities?: string | null;
  status: string;
  /** Motivo informado pela moderação quando o anúncio é rejeitado. */
  rejectReason?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  viewCount: number;
  _count: { conversations: number; leads?: number };
  createdAt: string;
  updatedAt: string;
}

/** O perfil da tela define de quem são os anúncios; o servidor confere o vínculo. */
export async function getMyListings(token: string, profile: Profile): Promise<OwnedListing[]> {
  const res = await fetch(`${getApiUrl()}/me/listings?context=${profile}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Falha ao buscar seus imóveis (${res.status})`);
  return res.json();
}

export interface MyStats {
  statusCounts: { pending: number; approved: number; rejected: number };
  bookingsByMonth: Record<string, number>;
  revenueByMonth: Record<string, number>;
  propertyRatings: Array<{ name: string; average: number }>;
  rentalRevenue: number;
  salesRevenue: number;
  /** Noites reservadas ÷ noites anunciadas (temporada) na janela; null quando não há o que medir. */
  occupancy?: { rate: number; bookedNights: number; availableNights: number; windowDays: number } | null;
}

export async function getMyStats(token: string, profile: Profile): Promise<MyStats> {
  const res = await fetch(`${getApiUrl()}/users/me/stats?context=${profile}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Falha ao buscar estatísticas (${res.status})`);
  return res.json();
}

export interface ReceivedBooking {
  id: string;
  startDate: string;
  endDate: string;
  status: string;
  // Calculada pelo servidor: FINISHED/EXPIRED dependem da data (ver lib/booking-phase.ts).
  phase?: string;
  price: number;
  discountedPrice: number | null;
  /** Proposta de alteração (datas/valor) aguardando resposta — só em reserva confirmada. */
  pendingChange?: import("@/components/dashboard/BookingChangePanel").BookingChangeData | null;
  listing: { id: string; name: string; image: string; price: number };
  user: { name: string; avatar: string | null; email: string; phone: string | null };
}

export interface ReceivedBookingsPage {
  bookings: ReceivedBooking[];
  total: number;
  page: number;
  totalPages: number;
}

export async function getReceivedBookings(
  token: string,
  page: number,
  search: string
): Promise<ReceivedBookingsPage> {
  const params = new URLSearchParams({ page: String(page), search });
  const res = await fetch(`${getApiUrl()}/users/me/received-bookings?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Falha ao buscar reservas recebidas (${res.status})`);
  return res.json();
}
