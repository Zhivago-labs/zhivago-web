import Link from "next/link";
import { ArrowLeft, ArrowRight, Camera, ExternalLink, House, MapPin } from "@/components/icons";
import { getListing, OPERATION_NAMES } from "@/lib/api";
import { priceUnitSuffix } from "@/lib/price";
import { getAdminListings, type AdminListing } from "@/lib/admin-api";
import { adminDeleteListingAction, approveListingAction, pendingListingAction, rejectListingAction } from "@/lib/actions/admin";
import { AdminActionButton } from "./AdminActionButton";
import { Badge, currency, date, Empty, Filters, number, Pagination, SearchForm, type Tone } from "./AdminUI";
import { adminHref } from "./admin-navigation";
import styles from "@/app/admin/page.module.css";

export const listingOptions = [
  { value: "PENDING", label: "Aguardando aprovação" },
  { value: "APPROVED", label: "Disponíveis" },
  { value: "REJECTED", label: "Devolvidos" },
  { value: "DRAFT", label: "Rascunhos" },
  { value: "SOLD", label: "Vendidos" },
  { value: "RENTED", label: "Alugados" },
  { value: "REMOVED", label: "Removidos" },
  { value: "ALL", label: "Todos" },
] as const;

const statuses: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "Aguardando aprovação", tone: "warning" },
  APPROVED: { label: "Publicado · disponível", tone: "positive" },
  REJECTED: { label: "Devolvido para ajustes", tone: "danger" },
  DRAFT: { label: "Rascunho", tone: "neutral" },
  SOLD: { label: "Vendido", tone: "accent" },
  RENTED: { label: "Alugado", tone: "accent" },
  REMOVED: { label: "Removido", tone: "neutral" },
};

function ListingBadge({ status }: { status: string }) {
  const item = Object.hasOwn(statuses, status) ? statuses[status] : { label: status, tone: "neutral" as const };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

function ListingActions({ listing }: { listing: Pick<AdminListing, "id" | "name" | "status"> }) {
  const fields = { id: listing.id };
  return (
    <div className={styles.actions}>
      {listing.status !== "APPROVED" && <AdminActionButton action={approveListingAction} fields={fields}
        label="Aprovar" confirmLabel="Aprovar anúncio" primary description={`Aprovar a publicação de “${listing.name}” no catálogo?`} />}
      {listing.status !== "REJECTED" && <AdminActionButton action={rejectListingAction} fields={fields}
        label="Rejeitar" confirmLabel="Rejeitar anúncio" reason danger description={`A justificativa será registrada e enviada ao anunciante de “${listing.name}”.`} />}
      {listing.status !== "PENDING" && <AdminActionButton action={pendingListingAction} fields={fields}
        label="Voltar à fila" description={`Alterar “${listing.name}” para pendente e devolver o anúncio à fila de revisão?`} />}
      {listing.status !== "REMOVED" && <AdminActionButton action={adminDeleteListingAction} fields={fields}
        label="Arquivar" confirmLabel="Arquivar anúncio" reason danger
        description={`Retirar “${listing.name}” do catálogo? O anúncio é arquivado: reservas, conversas, propostas e denúncias continuam disponíveis para as partes. O motivo é registrado e enviado ao anunciante.`} />}
    </div>
  );
}

function ListingCard({ listing, href }: { listing: AdminListing; href: string }) {
  const cover = listing.images?.[0];
  return (
    <article className={styles.listingCard}>
      <Link href={href} className={styles.listingMedia} tabIndex={-1} aria-hidden="true">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt="" loading="lazy" />
        ) : <div className={styles.noPhoto}><House size={31} /><span>Sem fotos</span></div>}
        <span className={styles.imageCount}><Camera size={14} /> {listing.images?.length ?? 0}</span>
      </Link>
      <div className={styles.listingBody}>
        <div className={styles.listingMeta}><ListingBadge status={listing.status} />
          <time dateTime={listing.createdAt}>{date.format(new Date(listing.createdAt))}</time></div>
        <h3><Link href={href}>{listing.name}</Link></h3>
        <p><MapPin size={15} /> {listing.location}</p>
        <strong className={styles.listingPrice}>{currency.format(listing.price)}
          {priceUnitSuffix(listing.operationType) && <small>{priceUnitSuffix(listing.operationType)}</small>}
        </strong>
        <p>{listing.organization?.name ?? listing.owner?.name ?? "Anunciante indisponível"}</p>
        <div className={styles.listingFooter}>
          <Link className={styles.textLink} href={href}>Revisar anúncio <ArrowRight size={16} /></Link>
        </div>
      </div>
    </article>
  );
}

async function ListingDetail({ token, id, back }: { token: string; id: string; back: string }) {
  const listing = await getListing(id, token);
  return (
    <div className={styles.stack}>
      <div><Link href={back} className={styles.secondaryButton}><ArrowLeft size={16} /> Voltar aos anúncios</Link></div>
      {!listing ? (
        <section className={styles.panel}><Empty title="Anúncio indisponível" detail="O anúncio pode ter sido removido." /></section>
      ) : (
        <>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div><h2>{listing.name}</h2><p>{listing.location}</p></div>
              <ListingBadge status={listing.status} />
            </div>
            {!!listing.images.length && (
              <div className={styles.gallery} aria-label="Fotos do anúncio">
                {listing.images.map((photo, index) => (
                  <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer"
                    aria-label={`Abrir foto ${index + 1} em nova aba`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.url} loading={index > 0 ? "lazy" : "eager"} alt={`Foto ${index + 1} de ${listing.name}`} />
                  </a>
                ))}
              </div>
            )}
            <div className={styles.detailContent}>
              <dl className={styles.facts}>
                <div><dt>Valor</dt><dd>{currency.format(listing.price)}{priceUnitSuffix(listing.operationType)}</dd></div>
                <div><dt>Modalidade</dt><dd>{OPERATION_NAMES[listing.operationType] ?? listing.operationType}</dd></div>
                <div><dt>Anunciante</dt><dd>{listing.organization?.name ?? listing.owner?.name ?? "—"}</dd></div>
                <div><dt>Cadastro</dt><dd>{date.format(new Date(listing.createdAt))}</dd></div>
                <div><dt>Quartos e banheiros</dt><dd>{listing.bedrooms} quarto(s), {listing.bathrooms} banheiro(s)</dd></div>
                <div><dt>Código do anúncio</dt><dd>{listing.id}</dd></div>
              </dl>
              <div><h3>Descrição</h3><p className={styles.preLine}>{listing.description || "Sem descrição cadastrada."}</p></div>
              <div className={styles.actions}>
                <Link href={adminHref("bookings", { listingId: id })} className={styles.secondaryButton}>Reservas do imóvel</Link>
                <Link href={adminHref("offers", { listingId: id })} className={styles.secondaryButton}>Propostas do imóvel</Link>
                <Link href={adminHref("reviews", { listingId: id })} className={styles.secondaryButton}>Avaliações do imóvel</Link>
                {!listing.isDemo && ["APPROVED", "SOLD", "RENTED"].includes(listing.status) && (
                  <Link href={`/imovel/${id}`} className={styles.secondaryButton} target="_blank" rel="noreferrer">Página pública <ExternalLink size={15} /></Link>
                )}
              </div>
            </div>
          </section>
          <section className={styles.panel} aria-label="Decisão de moderação">
            <div className={styles.panelHeader}><h2>Decisão de moderação</h2></div>
            <div className={styles.detailContent}><ListingActions listing={listing} /></div>
          </section>
        </>
      )}
    </div>
  );
}

export async function ModerationView({ token, status, sort, search, page, listing }: {
  token: string; status: string; sort: string; search: string; page: number; listing?: string;
}) {
  const query = { status, sort, q: search };
  if (listing) return <ListingDetail token={token} id={listing} back={adminHref("moderation", { ...query, page })} />;
  const { listings, total, totalPages } = await getAdminListings(token, status, page, { sort, search });
  return (
    <div className={styles.stack}>
      <div className={styles.toolbar}>
        <SearchForm view="moderation" query={{ status }} clearQuery={{ status, sort }} search={search} placeholder="Nome, local, anunciante ou código">
          <select name="sort" aria-label="Ordem dos anúncios" defaultValue={sort} key={sort}>
            <option value="newest">Mais recentes</option><option value="oldest">Mais antigos</option>
          </select>
        </SearchForm>
        <Filters view="moderation" query={{ sort, q: search }} label="Status do anúncio" param="status"
          current={status} options={listingOptions} />
      </div>
      <div className={styles.sectionSummary}>
        <h2>{status === "PENDING" ? "Fila de revisão" : "Anúncios cadastrados"}</h2>
        <span className={styles.resultCount}>{number.format(total)} {total === 1 ? "anúncio" : "anúncios"}</span>
      </div>
      {listings.length ? <div className={styles.listingGrid}>
        {listings.map((item) => <ListingCard key={item.id} listing={item}
          href={adminHref("moderation", { ...query, page, listing: item.id })} />)}
      </div> : <section className={styles.panel}>
        <Empty title={total ? "Nenhum anúncio nesta página" : "Nenhum anúncio neste filtro"}
          detail={search ? `Resultados para “${search}”.` : undefined}>
          {status !== "ALL" && <Link href={adminHref("moderation", { ...query, status: "ALL" })} className={styles.textLink}>Ver todos os anúncios <ArrowRight size={15} /></Link>}
        </Empty>
      </section>}
      <Pagination view="moderation" query={query} page={page} totalPages={totalPages} />
    </div>
  );
}
