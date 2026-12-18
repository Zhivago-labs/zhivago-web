"use client";
import { useRef, useState } from "react";
import { Pagination } from "@/components/Pagination";
import { searchText } from "@/lib/advertiser";
import { usePathname, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { MoreHoriz, EditPencil, Search, Building } from "@/components/icons";
import type { OwnedListing } from "@/lib/listings-api";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmSubmitButton } from "@/components/dashboard/ConfirmSubmitButton";
import { DiscountModal } from "@/components/dashboard/DiscountModal";
import { RejectListingButton } from "@/components/admin/RejectListingButton";
import { deleteListingAction, publishListingAction, unpublishListingAction, duplicateListingAction, approveOrgListingAction, relistListingAction, rejectOrgListingAction } from "@/lib/actions/listings";
import { avatarTone, initials, LISTING_STATUS_TONES, LISTING_STATUS_HINTS, LISTING_STATUS_LABELS as statusLabels } from "./workspace-ui";
import styles from "./Workspace.module.css";
const PAGE_SIZE = 20;
const currencyFormatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const operations: Record<string, string> = { SALE: "Venda", MONTHLY_RENT: "Aluguel", DAILY_RENT: "Temporada" };
export function CompactListings({ listings, role, userId, children }: {
  listings: OwnedListing[];
  role: string;
  userId: string;
  children: React.ReactNode;
}) {
  const results = useRef<HTMLParagraphElement>(null);
  const [requestedPage, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [operation, setOperation] = useState("");
  // A carteira já vem limitada ao escopo autorizado. Alterar apenas o recorte local
  // mantém a URL compartilhável sem repetir a consulta da carteira inteira.
  const pathname = usePathname();
  const statusParam = useSearchParams().get("status");
  const status = statusParam && Object.hasOwn(statusLabels, statusParam) ? statusParam : "";
  const soldCount = listings.filter(item => item.status === "SOLD").length;
  const statusHref = (value: string) => value ? pathname + "?status=" + value : pathname;

  function setStatus(value: string, push = false) {
    setPage(1);
    if (value === status) return;
    if (push) window.history.pushState(null, "", statusHref(value));
    else window.history.replaceState(null, "", statusHref(value));
  }
  const [agent, setAgent] = useState("");
  const [discount, setDiscount] = useState<OwnedListing | null>(null);
  const admin = ["OWNER", "ADMIN"].includes(role);
  const term = searchText(query.trim());
  const filtered = listings.filter(item =>
    (!term || searchText(item.name + " " + item.location).includes(term)) &&
    (!operation || item.operationType === operation) &&
    (!status || item.status === status) &&
    (!agent || item.agentId === agent)
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const agents = new Map(listings.filter(item => item.agent).map(item => [item.agent!.id, item.agent!.name]));
  return <>
    <nav className={styles.tabs} aria-label="Disponibilidade dos imóveis">
      <Link href={pathname} prefetch={false} onNavigate={(event) => { event.preventDefault(); setStatus("", true); }}
        aria-current={!status ? "page" : undefined}>Todos os imóveis <span>{listings.length}</span></Link>
      <Link href={statusHref("SOLD")} prefetch={false} onNavigate={(event) => { event.preventDefault(); setStatus("SOLD", true); }}
        aria-current={status === "SOLD" ? "page" : undefined}>Vendidos <span>{soldCount}</span></Link>
    </nav>
    {children}
    <div className={`${styles.filters} ${styles.toolbar}`}>
      <div className={styles.searchField}>
        <Search width={18} height={18} aria-hidden="true" />
        <input type="search" aria-label="Buscar imóvel" placeholder="Nome ou localização…" value={query}
          onChange={event => { setPage(1); setQuery(event.target.value); }} />
      </div>
      <select aria-label="Modalidade" value={operation} onChange={event => { setPage(1); setOperation(event.target.value); }}>
        <option value="">Modalidade</option>
        {Object.entries(operations).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <select aria-label="Status" value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">Todos os status</option>
        {Object.entries(statusLabels).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <select aria-label="Responsável pelo imóvel" value={agent} onChange={event => { setPage(1); setAgent(event.target.value); }}>
        <option value="">Todos os responsáveis</option>
        {[...agents].map(([id,name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </div>
    <p ref={results} tabIndex={-1} className={styles.resultCount} role="status">{filtered.length} {filtered.length === 1 ? "imóvel encontrado" : "imóveis encontrados"}</p>
    {filtered.length ? <div className={styles.tableWrap} role="region" aria-label="Carteira de imóveis" tabIndex={0}><table className={styles.table}><thead><tr><th>Imóvel</th><th>Modalidade / preço</th><th>Status</th><th>Responsável</th><th>Visualizações</th><th>Contatos</th><th>Ações</th></tr></thead><tbody>{rows.map(item => {
      const canEdit = admin || (role === "BROKER" && item.agentId === userId);
      const currency = currencyFormatter.format(item.price);
      const suffix = item.operationType === "DAILY_RENT" ? " / noite" : item.operationType === "MONTHLY_RENT" ? " / mês" : "";
      return <tr key={item.id}><td><div className={styles.property}>{item.images[0] ? <Image unoptimized src={item.images[0].url} alt="" width={64} height={48} loading="lazy" /> : <span className={styles.thumb}><Building width={24} height={24} aria-hidden="true" /></span>}<div><strong>{item.name}</strong><p className={styles.muted} style={{ fontSize: 12 }}>{item.location}</p></div></div></td><td data-label="Modalidade"><span className={styles.priceType}>{operations[item.operationType || ""] || (item.category === "venda" ? "Venda" : "Aluguel")}</span><span className={styles.price}>{currency}{suffix}</span></td><td data-label="Status"><span className={styles.badge} data-tone={LISTING_STATUS_TONES[item.status] ?? "slate"} title={LISTING_STATUS_HINTS[item.status]}>{statusLabels[item.status] || item.status}</span></td><td data-label="Responsável">{item.agent ? <span className={styles.channel}><span className={styles.avatar} data-tone={avatarTone(item.agent.name)} style={{ width: 26, height: 26, fontSize: 10 }}>{initials(item.agent.name)}</span>{item.agent.name}</span> : <span className={styles.muted}>Não atribuído</span>}</td><td data-label="Visualizações"><span className={styles.num}>{item.viewCount}</span></td><td data-label="Contatos"><span className={styles.num}>{item._count.leads ?? 0}</span></td><td><div className={styles.actions}>
        {canEdit ? <Link href={`/anuncios/${item.id}/editar`} className={`${styles.btn} ${styles.btnSmall}`}><EditPencil width={16} height={16} aria-hidden="true" /> Editar</Link> : item.status === "APPROVED" ? <Link href={`/imovel/${item.id}`} className={`${styles.btn} ${styles.btnSmall}`}>Visualizar</Link> : <span className={styles.muted}>Somente leitura</span>}
        {item.status === "APPROVED" && role !== "ASSISTANT" && <Link href={`/empresa/fichas?imovel=${item.id}`} className={`${styles.btn} ${styles.btnSmall}`} title="Gerar um link para o cliente preencher a ficha de interesse deste imóvel">Gerar ficha</Link>}
        {canEdit && <details className={styles.context}><summary aria-label={`Mais ações para ${item.name}`}><MoreHoriz width={20} height={20} /></summary><div>
          <ActionForm action={duplicateListingAction}><input type="hidden" name="id" value={item.id} /><button type="submit">Duplicar</button></ActionForm>
          <button type="button" onClick={() => setDiscount(item)}>Aplicar desconto</button>
          {item.status === "DRAFT" && <ActionForm action={publishListingAction}><input type="hidden" name="id" value={item.id} /><button type="submit">Enviar para publicação</button></ActionForm>}
          {item.status === "APPROVED" && <ActionForm action={unpublishListingAction}><input type="hidden" name="id" value={item.id} /><ConfirmSubmitButton confirmMessage={`Despublicar ${item.name}?`}>Despublicar</ConfirmSubmitButton></ActionForm>}
          {item.status === "RENTED" && <ActionForm action={relistListingAction}><input type="hidden" name="id" value={item.id} /><button type="submit">Disponibilizar novamente</button></ActionForm>}
          {admin && item.status === "PENDING" && <><ActionForm action={approveOrgListingAction}><input type="hidden" name="id" value={item.id} /><button type="submit">Aprovar anúncio</button></ActionForm><ActionForm action={rejectOrgListingAction}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="reason" /><RejectListingButton listingName={item.name} className={styles.danger} /></ActionForm></>}
          {admin && <><Link href="/equipe">Redistribuir responsável</Link><ActionForm action={deleteListingAction}><input type="hidden" name="id" value={item.id} /><ConfirmSubmitButton className={styles.danger} confirmMessage={`Arquivar ${item.name}? Ele sai da busca e não recebe novos negócios; reservas, conversas e propostas existentes continuam disponíveis.`}>Arquivar anúncio</ConfirmSubmitButton></ActionForm></>}
        </div></details>}
      </div></td></tr>;
    })}</tbody></table></div> : <div className={styles.emptyState}><Building aria-hidden="true" /><strong>{listings.length ? "Nenhum imóvel para os filtros selecionados" : "Nenhum imóvel neste escopo"}</strong><span>{listings.length ? "Ajuste a busca ou os filtros acima." : "Os anúncios da imobiliária aparecem aqui assim que forem criados."}</span></div>}
    <Pagination
      page={page}
      totalPages={totalPages}
      totalItems={filtered.length}
      pageSize={PAGE_SIZE}
      itemLabel="imóveis"
      onPageChange={(next) => {
        setPage(next);
        results.current?.focus({ preventScroll: true });
        results.current?.scrollIntoView({ block: "start", behavior: "instant" });
      }}
    />
    {discount && <DiscountModal listing={discount} onClose={() => setDiscount(null)} />}
  </>;
}
