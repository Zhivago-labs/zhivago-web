"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ContactsTabs, type ContactsTab } from "./ContactsTabs";
import { ExternalContactForm } from "./ExternalContactForm";
import { ExternalContactLink } from "./ExternalContactLink";
import { setExternalContactStatusAction } from "@/lib/actions/external-contacts";
import { EXTERNAL_CHANNEL_LABELS, EXTERNAL_STATUSES, whatsappHref, type ExternalContactsPage, type ExternalStatus } from "@/lib/external-contacts";
import { Phone, Plus, Search } from "@/components/icons";
import styles from "./Contacts.module.css";
import ext from "./ExternalContacts.module.css";

const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/**
 * Aba "Fora do site" de Contatos: quem chegou por telefone, WhatsApp, plantão ou indicação e ainda
 * não tem conta/imóvel. Em aberto ordenados pelo próximo passo (atrasado em destaque); vincular a
 * uma conta transforma em oportunidade.
 */
export function ExternalContactsView({
  data,
  status,
  search,
  counts,
  showUnassigned,
  listings,
  responsibles,
}: {
  data: ExternalContactsPage | null;
  status: ExternalStatus;
  search: string;
  counts: { people?: number; opportunities?: number; unassigned?: number };
  showUnassigned: boolean;
  listings: { id: string; name: string }[];
  responsibles: { memberId: string; name: string }[];
}) {
  const hrefFor = (tab: ContactsTab) => (tab === "people" ? "/empresa/contatos" : `/empresa/contatos?view=${tab}`);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rowError, setRowError] = useState<string | null>(null);
  // Data de referência fixada na montagem (render puro): basta para marcar "atrasado".
  const [now] = useState(() => Date.now());
  const base = (params: Record<string, string>) => {
    const q = new URLSearchParams({ view: "external", ...params });
    for (const [k, v] of [...q.entries()]) if (!v) q.delete(k);
    return `/empresa/contatos?${q}`;
  };
  const chooser = data?.canChooseResponsible ? responsibles : [];
  const newButton = data?.canCreate ? (
    <ExternalContactForm listings={listings} responsibles={chooser} triggerClassName={styles.primaryBtn}
      trigger={<><Plus width={18} height={18} aria-hidden="true" />Novo contato</>} />
  ) : undefined;
  const setStatus = (id: string, next: "OPEN" | "ARCHIVED") => startTransition(async () => {
    setRowError(null);
    const r = await setExternalContactStatusAction(id, next);
    if (r.error) setRowError(r.error);
    else router.refresh();
  });
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <main className={styles.page}>
      <ContactsTabs active="external" counts={{ ...counts, external: data?.totals.OPEN }} showUnassigned={showUnassigned} hrefFor={hrefFor} actions={newButton} />

      {!data ? (
        <div className={`${styles.surface} ${styles.empty}`} role="alert">
          <strong>Não foi possível carregar os contatos de fora do site</strong>
          <span>Verifique a conexão e tente de novo.</span>
          <button type="button" className={styles.secondaryBtn} onClick={() => router.refresh()}>Tentar novamente</button>
        </div>
      ) : (
        <section className={styles.surface} aria-busy={isPending}>
          {isPending && <div className={styles.progress} role="progressbar" aria-label="Atualizando a lista" />}
          <nav className={styles.views} aria-label="Situação dos contatos de fora do site">
            {EXTERNAL_STATUSES.map((s) => (
              <Link key={s.value} href={base({ status: s.value === "OPEN" ? "" : s.value, search })} scroll={false} aria-current={status === s.value ? "page" : undefined}>
                {s.label} <span className={styles.switchCount}>{data.totals[s.value] ?? 0}</span>
              </Link>
            ))}
          </nav>
          <form className={styles.toolbar} action="/empresa/contatos" role="search">
            <input type="hidden" name="view" value="external" />
            {status !== "OPEN" && <input type="hidden" name="status" value={status} />}
            <label className={styles.search}>
              <Search width={15} height={15} aria-hidden="true" />
              <span className={styles.srOnly}>Buscar por nome, telefone, e-mail ou interesse</span>
              <input name="search" defaultValue={search} placeholder="Nome, telefone, e-mail ou interesse" maxLength={120} />
            </label>
            <button type="submit" className={styles.toolButton}>Buscar</button>
            {search && <Link className={styles.linkBtn} href={base({ status: status === "OPEN" ? "" : status })}>Limpar busca</Link>}
          </form>
          {rowError && <p className={styles.previewError} role="alert">{rowError}</p>}

          {data.items.length === 0 ? (
            <div className={styles.empty}>
              <Phone aria-hidden="true" />
              <strong>{search ? "Nenhum contato encontrado" : status === "OPEN" ? "Nenhum contato de fora do site em aberto" : status === "LINKED" ? "Nenhum contato virou oportunidade ainda" : "Nenhum contato arquivado"}</strong>
              {status === "OPEN" && !search && <span>Registre aqui quem chegou por telefone, WhatsApp, plantão ou indicação — sem exigir conta nem imóvel. Quando a pessoa tiver conta, vincule para virar oportunidade.</span>}
            </div>
          ) : (
            <div className={styles.tableScroll}>
              <table className={`${styles.table} ${ext.table}`}>
                <thead>
                  <tr>
                    <th>Nome</th><th>Contato</th><th>Canal</th><th>Procura</th>
                    <th>{status === "LINKED" ? "Oportunidade" : "Próximo passo"}</th><th>Responsável</th>
                    <th data-col="actions"><span className={styles.srOnly}>Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((c) => {
                    const overdue = c.status === "OPEN" && c.nextStepAt && new Date(c.nextStepAt).getTime() < now;
                    const wa = c.phone ? whatsappHref(c.phone) : null;
                    return (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.name}</strong>{c.interestForm && <Link className={ext.badge} href="/empresa/fichas?status=RECEIVED" title="O próprio cliente preencheu a ficha de interesse">via ficha</Link>}
                          <span className={styles.sub}>{c.interestForm ? "Ficha enviada" : "Registrado"} em {when(c.createdAt)}{c.createdBy ? ` ${c.interestForm ? "· link de" : "por"} ${c.createdBy.user.name}` : ""}</span>
                        </td>
                        <td>
                          {c.phone && <span className={styles.contactValue}><a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}>{c.phone}</a>{wa && <a className={styles.linkBtn} href={wa} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${c.name}`}>WhatsApp</a>}</span>}
                          {c.email && <span className={styles.sub}><a href={`mailto:${c.email}`}>{c.email}</a></span>}
                        </td>
                        <td data-label="Canal">{EXTERNAL_CHANNEL_LABELS[c.channel] ?? c.channel}</td>
                        <td data-label="Procura"><span className={styles.truncate} title={c.interest ?? undefined}>{c.interest ?? <em className={styles.muted}>—</em>}</span>{c.listing && <span className={styles.sub}>{c.listing.name}</span>}</td>
                        <td data-label={c.status === "LINKED" ? undefined : "Próximo passo"}>
                          {c.status === "LINKED" && c.linkedLeadId ? (
                            <Link className={styles.linkBtn} href={`/imobiliaria/leads/${c.linkedLeadId}?back=${encodeURIComponent("/empresa/contatos?view=external&status=LINKED")}`}>Abrir oportunidade</Link>
                          ) : c.nextStep || c.nextStepAt ? (
                            <>
                              <span className={styles.truncate}>{c.nextStep ?? "Retomar contato"}</span>
                              {c.nextStepAt && <span className={`${styles.sub} ${overdue ? ext.overdue : ""}`}>{overdue ? "Atrasado · " : ""}{when(c.nextStepAt)}</span>}
                            </>
                          ) : <em className={styles.muted}>Sem próximo passo</em>}
                        </td>
                        <td data-label="Responsável">{c.responsible?.user.name ?? <em className={styles.muted}>Sem responsável</em>}</td>
                        <td data-col="actions">
                          {c.canEdit && c.status !== "LINKED" && (
                            <span className={styles.rowActions}>
                              {c.status === "OPEN" && <ExternalContactLink contact={c} listings={listings} triggerClassName={styles.secondaryBtn} />}
                              <ExternalContactForm contact={c} listings={listings} responsibles={chooser} triggerClassName={styles.linkBtn} trigger="Editar" />
                              {c.status === "OPEN"
                                ? <button type="button" className={styles.linkBtn} onClick={() => setStatus(c.id, "ARCHIVED")} disabled={isPending}>Arquivar</button>
                                : <button type="button" className={styles.linkBtn} onClick={() => setStatus(c.id, "OPEN")} disabled={isPending}>Reativar</button>}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {data.total > data.limit && (
            <div className={styles.footer}>
              <p>{data.total} contatos</p>
              <div className={styles.pager}>
                {data.page > 1 ? <Link href={base({ status: status === "OPEN" ? "" : status, search, page: String(data.page - 1) })}>Anterior</Link> : <span />}
                <span>Página {data.page} de {totalPages}</span>
                {data.page < totalPages ? <Link href={base({ status: status === "OPEN" ? "" : status, search, page: String(data.page + 1) })}>Próxima</Link> : <span />}
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
