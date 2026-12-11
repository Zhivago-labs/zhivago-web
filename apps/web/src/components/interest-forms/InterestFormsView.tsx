"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GenerateInterestForm } from "./GenerateInterestForm";
import { cancelInterestFormAction } from "@/lib/actions/interest-forms";
import {
  INTEREST_FORM_FILTERS,
  INTEREST_FORM_STATE_LABELS,
  interestFormMessage,
  interestFormUrl,
  interestFormWhatsAppHref,
  type InterestFormFilter,
  type InterestFormItem,
  type InterestFormsPage,
} from "@/lib/interest-forms";
import { ClipboardCheck, Plus } from "@/components/icons";
import styles from "@/components/contacts/Contacts.module.css";
import own from "./InterestForms.module.css";

const when = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });

function contactHref(f: InterestFormItem): string | null {
  const c = f.externalContact;
  if (!c) return null;
  if (c.linkedLeadId) return `/imobiliaria/leads/${c.linkedLeadId}?back=${encodeURIComponent("/empresa/fichas")}`;
  const status = c.status === "OPEN" ? "" : `&status=${c.status}`;
  return `/empresa/contatos?view=external${status}&search=${encodeURIComponent(c.phone ?? c.name)}`;
}

/**
 * Fichas de interesse: links que a equipe gerou para um imóvel e mandou ao cliente. "Aguardando
 * resposta" quer dizer só que o link foi gerado e ainda pode ser preenchido (não que o cliente já o
 * recebeu). Quando o cliente envia, a ficha passa a "Recebida" e leva ao contato criado.
 */
export function InterestFormsView({
  data,
  filter,
  listings,
  preselectListingId,
}: {
  data: InterestFormsPage | null;
  filter: InterestFormFilter;
  listings: { id: string; name: string }[];
  preselectListingId?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rowError, setRowError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const base = (params: Record<string, string>) => {
    const q = new URLSearchParams(params);
    for (const [k, v] of [...q.entries()]) if (!v) q.delete(k);
    const s = q.toString();
    return s ? `/empresa/fichas?${s}` : "/empresa/fichas";
  };
  const urlOf = (token: string) => interestFormUrl(window.location.origin, token);

  const copy = async (f: InterestFormItem) => {
    if (!f.token) return;
    setRowError(null);
    try {
      await navigator.clipboard.writeText(urlOf(f.token));
      setCopiedId(f.id);
    } catch {
      setRowError("Não deu para copiar automaticamente.");
    }
  };
  const openWhatsApp = (f: InterestFormItem) => {
    if (!f.token) return;
    const message = interestFormMessage(urlOf(f.token), f.listing.name, f.contactName);
    window.open(interestFormWhatsAppHref(message, f.contactPhone), "_blank", "noopener,noreferrer");
  };
  const cancel = (f: InterestFormItem) => {
    if (!window.confirm(`Cancelar a ficha de ${f.listing.name}? O link deixa de aceitar respostas.`)) return;
    startTransition(async () => {
      setRowError(null);
      const r = await cancelInterestFormAction(f.id);
      if (r.error) setRowError(r.error);
      else router.refresh();
    });
  };
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const generate = data?.canCreate ? (
    <GenerateInterestForm
      listings={listings}
      triggerClassName={styles.primaryBtn}
      trigger={<><Plus width={18} height={18} aria-hidden="true" />Gerar ficha</>}
      initialListingId={preselectListingId}
      openOnMount={!!preselectListingId}
    />
  ) : null;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>Atendimento</span>
          <h1>Fichas de interesse</h1>
          <p>Gere um link do imóvel para o cliente preencher. A resposta entra em Contatos › Fora do site.</p>
        </div>
        {generate && <div className={styles.headerActions}>{generate}</div>}
      </header>

      {!data ? (
        <div className={`${styles.surface} ${styles.empty}`} role="alert">
          <strong>Não foi possível carregar as fichas</strong>
          <span>Verifique a conexão e tente de novo.</span>
          <button type="button" className={styles.secondaryBtn} onClick={() => router.refresh()}>Tentar novamente</button>
        </div>
      ) : (
        <section className={styles.surface} aria-busy={isPending}>
          {isPending && <div className={styles.progress} role="progressbar" aria-label="Atualizando a lista" />}
          <nav className={styles.views} aria-label="Situação das fichas">
            {INTEREST_FORM_FILTERS.map((f) => (
              <Link key={f.value} href={base({ status: f.value === "ALL" ? "" : f.value })} scroll={false} aria-current={filter === f.value ? "page" : undefined}>
                {f.label} <span className={styles.switchCount}>{data.totals[f.value] ?? 0}</span>
              </Link>
            ))}
          </nav>
          {rowError && <p className={styles.previewError} role="alert">{rowError}</p>}

          {data.items.length === 0 ? (
            <div className={styles.empty}>
              <ClipboardCheck aria-hidden="true" />
              <strong>{filter === "PENDING" ? "Nenhuma ficha aguardando resposta" : filter === "RECEIVED" ? "Nenhuma ficha recebida ainda" : "Nenhuma ficha gerada ainda"}</strong>
              {filter === "ALL" && <span>Conversando com alguém pelo WhatsApp sobre um imóvel? Gere a ficha, mande o link e o cliente preenche os dados sozinho.</span>}
            </div>
          ) : (
            <div className={styles.tableScroll}>
              <table className={`${styles.table} ${own.table}`}>
                <thead>
                  <tr>
                    <th>Contato</th><th>Imóvel</th><th>Gerada por</th><th>Status</th>
                    <th data-col="actions"><span className={styles.srOnly}>Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((f) => {
                    const name = f.externalContact?.name ?? f.contactName;
                    const href = contactHref(f);
                    return (
                      <tr key={f.id}>
                        <td>
                          <strong>{name ?? <em className={styles.muted}>Sem nome anotado</em>}</strong>
                          {(f.externalContact?.phone ?? f.contactPhone) && <span className={styles.sub}>{f.externalContact?.phone ?? f.contactPhone}</span>}
                        </td>
                        <td data-label="Imóvel"><span className={styles.truncate} title={f.listing.name}>{f.listing.name}</span>{f.askVisit && <span className={styles.sub}>Pergunta dia de visita</span>}</td>
                        <td data-label="Gerada por">{f.createdBy?.name ?? <em className={styles.muted}>—</em>}<span className={styles.sub}>{when(f.createdAt)}</span></td>
                        <td data-label="Status">
                          <span className={own.state} data-state={f.state}>{INTEREST_FORM_STATE_LABELS[f.state]}</span>
                          <span className={styles.sub}>
                            {f.state === "RECEIVED" && f.submittedAt ? `em ${when(f.submittedAt)}`
                              : f.state === "PENDING" ? `vale até ${day(f.expiresAt)}`
                              : f.state === "CANCELED" && f.canceledAt ? `em ${when(f.canceledAt)}`
                              : f.state === "EXPIRED" ? `em ${day(f.expiresAt)}` : ""}
                          </span>
                        </td>
                        <td data-col="actions">
                          <span className={styles.rowActions}>
                            {f.state === "PENDING" && f.token && (
                              <>
                                <button type="button" className={styles.secondaryBtn} onClick={() => copy(f)}>{copiedId === f.id ? "Link copiado" : "Copiar link"}</button>
                                <button type="button" className={styles.linkBtn} onClick={() => openWhatsApp(f)}>WhatsApp</button>
                              </>
                            )}
                            {f.canCancel && <button type="button" className={styles.linkBtn} onClick={() => cancel(f)} disabled={isPending}>Cancelar</button>}
                            {f.state === "RECEIVED" && href && (
                              <Link className={styles.secondaryBtn} href={href}>{f.externalContact?.linkedLeadId ? "Abrir oportunidade" : "Ver contato"}</Link>
                            )}
                          </span>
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
              <p>{data.total} fichas</p>
              <div className={styles.pager}>
                {data.page > 1 ? <Link href={base({ status: filter === "ALL" ? "" : filter, page: String(data.page - 1) })}>Anterior</Link> : <span />}
                <span>Página {data.page} de {totalPages}</span>
                {data.page < totalPages ? <Link href={base({ status: filter === "ALL" ? "" : filter, page: String(data.page + 1) })}>Próxima</Link> : <span />}
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
