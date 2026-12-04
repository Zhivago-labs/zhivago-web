import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Star } from "@/components/icons";
import { getAdminBookings, getAdminOffers, getAdminReviews } from "@/lib/admin-api";
import { adminDeleteReviewAction, forceCancelBookingAction } from "@/lib/actions/admin";
import { AdminActionButton } from "./AdminActionButton";
import { Badge, currency, date, Filters, Identity, number, Pagination, Records, type Tone } from "./AdminUI";
import { adminHref, type AdminView } from "./admin-navigation";
import styles from "@/app/admin/page.module.css";

export const bookingOptions = [
  { value: "ALL", label: "Todas" },
  { value: "PENDING", label: "Pendentes" },
  { value: "CONFIRMED", label: "Confirmadas" },
  { value: "REJECTED", label: "Rejeitadas" },
  { value: "CANCELLED", label: "Canceladas" },
];

export const offerOptions = [
  { value: "ALL", label: "Todas" },
  { value: "PENDING", label: "Pendentes" },
  { value: "ACCEPTED", label: "Aceitas" },
  { value: "REJECTED", label: "Recusadas" },
  { value: "CANCELLED", label: "Canceladas" },
];

const tones: Record<string, Tone> = { PENDING: "warning", CONFIRMED: "positive", ACCEPTED: "positive", REJECTED: "danger" };
const stateNames: Record<string, string> = {
  PENDING: "Pendente", CONFIRMED: "Confirmada", ACCEPTED: "Aceita", CANCELLED: "Cancelada", REJECTED: "Rejeitada",
};

function Status({ value, offer }: { value: string; offer?: boolean }) {
  const label = offer && value === "REJECTED" ? "Recusada" : (Object.hasOwn(stateNames, value) ? stateNames[value] : value);
  return <Badge tone={Object.hasOwn(tones, value) ? tones[value] : "neutral"}>{label}</Badge>;
}

function ListingLink({ listing }: { listing: { id: string; name: string } }) {
  return <Link className={styles.recordLink} href={adminHref("moderation", { listing: listing.id })}>{listing.name} <ArrowUpRight size={14} /></Link>;
}

function ListingScope({ view, listingId, status }: { view: AdminView; listingId: string; status?: string }) {
  return (
    <div className={styles.scope}>
      <Link className={styles.textLink} href={adminHref("moderation", { listing: listingId })}><ArrowLeft size={16} /> Voltar ao anúncio</Link>
      <Link className={styles.secondaryButton} href={adminHref(view, { status })}>Todos os imóveis</Link>
    </div>
  );
}

type Props = { token: string; page: number; listingId?: string };

export async function BookingsView({ token, status, page, listingId }: Props & { status: string }) {
  const { bookings, total, totalPages } = await getAdminBookings(token, status, page, listingId);
  const rows = bookings.map((booking) => ({
    id: booking.id, cells: [
      <ListingLink key="imovel" listing={booking.listing} />,
      <Identity key="hospede" name={booking.user.name} detail={booking.user.email} />,
      <Identity key="periodo" name={date.format(new Date(booking.startDate))} detail={`Até ${date.format(new Date(booking.endDate))}`} />,
      <Status key="status" value={booking.status} />,
      ["PENDING", "CONFIRMED"].includes(booking.status) ? (
        <AdminActionButton key="acoes" action={forceCancelBookingAction} fields={{ id: booking.id }} label="Cancelar reserva"
          reason danger description={`Cancelar a reserva de “${booking.listing.name}” e registrar o motivo na auditoria?`} />
      ) : "—",
    ],
  }));
  return (
    <div className={styles.stack}>
      {listingId && <ListingScope view="bookings" listingId={listingId} status={status} />}
      <div className={styles.toolbar}><Filters view="bookings" query={{ listingId }} label="Status da reserva"
        param="status" options={bookingOptions} current={status} /></div>
      <Records title="Reservas registradas" total={total} columns={["Imóvel", "Hóspede", "Período", "Status", "Ações"]}
        rows={rows} empty="Nenhuma reserva encontrada"
        footer={<Pagination view="bookings" query={{ listingId, status }} page={page} totalPages={totalPages} />} />
    </div>
  );
}

export async function OffersView({ token, status, page, listingId }: Props & { status: string }) {
  const { offers, total, totalPages } = await getAdminOffers(token, status, page, listingId);
  const rows = offers.map((offer) => ({
    id: offer.id, cells: [
      <ListingLink key="imovel" listing={offer.listing} />,
      <Identity key="interessado" name={offer.buyer.name} detail={offer.buyer.email} />,
      <Identity key="valor" name={currency.format(offer.value)} detail={offer.paymentMethod} />,
      <Status key="status" value={offer.status} offer />,
      date.format(new Date(offer.createdAt)),
    ],
  }));
  return (
    <div className={styles.stack}>
      {listingId && <ListingScope view="offers" listingId={listingId} status={status} />}
      <div className={styles.toolbar}><Filters view="offers" query={{ listingId }} label="Status da proposta"
        param="status" options={offerOptions} current={status} /></div>
      <Records title="Propostas registradas" total={total} columns={["Imóvel", "Interessado", "Valor", "Status", "Enviada em"]}
        rows={rows} empty="Nenhuma proposta encontrada"
        footer={<Pagination view="offers" query={{ listingId, status }} page={page} totalPages={totalPages} />} />
    </div>
  );
}

export async function ReviewsView({ token, page, listingId }: Props) {
  const { reviews, total, totalPages } = await getAdminReviews(token, page, listingId);
  const rows = reviews.map((review) => ({
    id: review.id, cells: [
      <ListingLink key="imovel" listing={review.listing} />,
      <Identity key="autor" name={review.user.name} detail={review.user.email} />,
      <span key="nota" className={styles.rating}><Star size={16} weight="fill" /> {number.format(review.rating)} / 5</span>,
      <div key="comentario" className={styles.reviewComment}><p>{review.comment || "Sem comentário"}</p><small>{date.format(new Date(review.createdAt))}</small></div>,
      <AdminActionButton key="acoes" action={adminDeleteReviewAction} fields={{ id: review.id }} label="Excluir avaliação"
        danger description={`Excluir definitivamente a avaliação de “${review.user.name}” em “${review.listing.name}”?`} />,
    ],
  }));
  return (
    <div className={styles.stack}>
      {listingId && <ListingScope view="reviews" listingId={listingId} />}
      <Records title="Avaliações publicadas" total={total} columns={["Imóvel", "Autor", "Nota", "Comentário", "Ações"]}
        rows={rows} empty="Nenhuma avaliação encontrada"
        footer={<Pagination view="reviews" query={{ listingId }} page={page} totalPages={totalPages} />} />
    </div>
  );
}
