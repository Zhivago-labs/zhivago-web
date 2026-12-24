import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireAuth } from "@/lib/session";
import { getApiUrl } from "@/lib/api";
import { GuestBookingItem, type GuestBookingData } from "@/components/dashboard/GuestBookingItem";
import { CalendarRange, ArrowLeft, Search, Building2, AlertTriangle, RefreshCw } from "@/components/icons";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Minhas Reservas — Zhivago",
};

/**
 * Falha de consulta NÃO é "nenhuma reserva": a tela não pode afirmar que a pessoa nunca reservou
 * quando apenas não conseguiu perguntar ao servidor. `null` = não foi possível carregar.
 */
async function getMyBookings(token: string): Promise<GuestBookingData[] | null> {
  let res: Response;
  try {
    res = await fetch(`${getApiUrl()}/users/me/bookings`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  const data: unknown = await res.json().catch(() => null);
  return Array.isArray(data) ? (data as GuestBookingData[]) : null;
}

export default async function MinhasReservasPage() {
  const { token, user } = await requireAuth("/minhas-reservas");

  // Contas do tipo Imobiliária / CNPJ acompanham reservas recebidas pelo Dashboard —
  // exceto quando é um admin usando essa conta, mesma exceção aplicada no resto do app.
  if (user.accountType === "AGENCY" && user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const bookings = await getMyBookings(token);

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <div className={styles.header}>
          <Link href={user.role === "ADMIN" ? "/imoveis" : "/dashboard"} className={styles.backLink}>
            <ArrowLeft size={18} />
            {user.role === "ADMIN" ? "Voltar aos imóveis" : "Voltar ao Dashboard"}
          </Link>

          <div className={styles.titleRow}>
            <h1 className={styles.title}>
              <CalendarRange size={28} className={styles.titleIcon} />
              Minhas Reservas & Estadias
            </h1>
            {bookings && (
              <span className={styles.countBadge}>
                {bookings.length} {bookings.length === 1 ? "reserva" : "reservas"}
              </span>
            )}
          </div>
          <p className={styles.subtitle}>
            Acompanhe o status das suas solicitações de aluguel por temporada, estadias confirmadas e histórico completo.
          </p>
        </div>

        {bookings === null ? (
          <div className={styles.emptyCard} role="alert">
            <div className={`${styles.emptyIconCircle} ${styles.errorIconCircle}`}>
              <AlertTriangle size={36} />
            </div>
            <h2 className={styles.emptyTitle}>Não conseguimos carregar suas reservas agora</h2>
            <p className={styles.emptyText}>
              Suas reservas continuam registradas — o problema foi só ao consultá-las. Tente de novo em instantes antes de fazer um novo pedido.
            </p>
            {/* Link comum (não <Link>): recarrega a página e refaz a consulta no servidor. */}
            <a href="/minhas-reservas" className={styles.exploreButton}>
              <RefreshCw size={18} />
              Tentar novamente
            </a>
          </div>
        ) : bookings.length === 0 ? (
          <div className={styles.emptyCard}>
            <div className={styles.emptyIconCircle}>
              <Building2 size={36} />
            </div>
            <h2 className={styles.emptyTitle}>Nenhuma reserva encontrada</h2>
            <p className={styles.emptyText}>
              Você ainda não realizou nenhuma solicitação de reserva de imóvel. Explore nossas opções de casas e apartamentos para sua próxima viagem!
            </p>
            <Link href="/imoveis?categoria=temporada" className={styles.exploreButton}>
              <Search size={18} />
              Explorar imóveis de temporada
            </Link>
          </div>
        ) : (
          <div className={styles.bookingsList}>
            {bookings.map((booking) => (
              <GuestBookingItem key={booking.id} booking={booking} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
