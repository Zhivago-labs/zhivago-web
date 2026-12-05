"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { CheckCircle, Clock, ExternalLink, Timer, Mail, Phone, Search, Shuffle, UserCheck, UserXmark, Xmark } from "@/components/icons";
import type { UnassignedQueue } from "@/lib/workspace-types";
import { OPERATION_LABELS, SOURCE_LABELS } from "@/lib/leads-api";
import { assignFromQueue, autoDistributeQueue, claimFromQueue, type QueueActionResult } from "@/lib/actions/queue";
import { avatarTone, fmtDateTime, fmtHours, initials } from "@/components/workspace/workspace-ui";
import { ContactsTabs } from "./ContactsTabs";
import styles from "./Contacts.module.css";
import q from "./Queue.module.css";

type Assignee = { memberId: string; name: string; eligible: boolean; ineligibleReason: string | null; openLeads: number };

/** Faixa de espera: até 1 h está em dia, até 24 h pede atenção, depois disso está atrasado. */
function waitTone(hours: number): "green" | "amber" | "red" {
  return hours < 1 ? "green" : hours < 24 ? "amber" : "red";
}

/**
 * Aba "Sem responsável" de Contatos. Lógica nova:
 * - todos que podem receber leads veem a fila inteira e podem "Pegar" (o primeiro que pega leva —
 *   o backend garante isso dentro da trava do lead);
 * - a gestão atribui direto na linha, em lote para uma pessoa, ou distribui em rodízio entre quem
 *   pode receber agora (selecionados ou a fila toda);
 * - assistente só acompanha.
 */
export function UnassignedQueueView({
  queue,
  assignees,
  counts,
  canRegister,
  registerSlot,
}: {
  queue: UnassignedQueue | null;
  assignees: Assignee[];
  counts: { people?: number; opportunities?: number };
  canRegister: boolean;
  registerSlot?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [rawSelected, setSelected] = useState<Set<string>>(new Set());
  const [bulkTarget, setBulkTarget] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<QueueActionResult | null>(null);
  const [search, setSearch] = useState(searchParams.get("search") ?? "");

  const viewer = queue?.viewer;
  const canManage = !!viewer?.canManage;
  const eligibleAssignees = useMemo(() => assignees.filter((a) => a.eligible), [assignees]);
  const items = queue?.items ?? [];
  const pageIds = items.map((i) => i.id);
  // Lista mudou (pegaram/atribuíram): a seleção vale só para o que ainda está na fila.
  const selected = new Set([...rawSelected].filter((id) => pageIds.includes(id)));
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const setParams = useCallback((changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(window.location.search);
    next.set("view", "unassigned");
    for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); }
    if (!("page" in changes)) next.delete("page");
    startTransition(() => router.push(`${pathname}?${next}`, { scroll: false }));
  }, [pathname, router]);

  // Busca com pausa, como em Pessoas/Oportunidades.
  useEffect(() => {
    const current = new URLSearchParams(window.location.search).get("search") ?? "";
    if (search.trim() === current) return;
    const timer = setTimeout(() => setParams({ search: search.trim() || undefined }), 350);
    return () => clearTimeout(timer);
  }, [search, setParams]);

  async function run(key: string, action: () => Promise<QueueActionResult>) {
    setBusy(key);
    try {
      const result = await action();
      setToast(result);
      if (result.ok) setSelected(new Set());
      startTransition(() => router.refresh());
    } finally {
      setBusy(null);
    }
  }

  const toggle = (id: string) => setSelected(() => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const summary = queue?.summary;
  const totalPages = queue ? Math.max(1, Math.ceil(queue.total / queue.limit)) : 1;
  const filtered = !!(searchParams.get("search") || searchParams.get("source"));

  return (
    <main className={styles.page}>
      <ContactsTabs
        active="unassigned"
        counts={{ ...counts, unassigned: summary?.total }}
        showUnassigned
        hrefFor={(tab) => (tab === "unassigned" || tab === "external" || tab === "opportunities" ? `${pathname}?view=${tab}` : pathname)}
        actions={canRegister ? registerSlot : undefined}
      />

      {!queue ? (
        <div className={`${styles.surface} ${styles.empty}`} role="alert">
          <strong>Não foi possível carregar a fila</strong>
          <span>Verifique a conexão e tente de novo.</span>
          <button type="button" className={styles.secondaryBtn} onClick={() => router.refresh()}>Tentar novamente</button>
        </div>
      ) : (
        <>
          <section className={q.stats} aria-label="Resumo da fila">
            <div className={q.stat} data-tone="accent"><UserXmark aria-hidden="true" /><div><strong>{summary!.total}</strong><span>na fila agora</span></div></div>
            <div className={q.stat} data-tone="amber"><Clock aria-hidden="true" /><div><strong>{summary!.over1h}</strong><span>esperando há mais de 1 h</span></div></div>
            <div className={q.stat} data-tone="red"><Timer aria-hidden="true" /><div><strong>{summary!.over24h}</strong><span>esperando há mais de 24 h</span></div></div>
            <div className={q.stat} data-tone="slate"><Clock aria-hidden="true" /><div><strong>{summary!.oldestHours === null ? "—" : fmtHours(summary!.oldestHours)}</strong><span>espera da mais antiga</span></div></div>
          </section>

          {!viewer!.canClaim && !canManage && (
            <p className={q.notice}><UserXmark width={16} height={16} aria-hidden="true" />Você está vendo a fila, mas não pode pegar oportunidades agora: {viewer!.claimBlockedReason ?? "seu papel não recebe leads"}</p>
          )}

          <section className={styles.surface} aria-busy={isPending}>
            {isPending && <div className={styles.progress} role="progressbar" aria-label="Atualizando a fila" />}
            <div className={styles.toolbar}>
              <div className={styles.search}>
                <Search width={16} height={16} aria-hidden="true" />
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nome, telefone, e-mail ou imóvel" aria-label="Buscar na fila" maxLength={120} />
              </div>
              <select className={styles.quick} aria-label="Canal de entrada" value={searchParams.get("source") ?? ""} onChange={(e) => setParams({ source: e.target.value || undefined })} data-active={!!searchParams.get("source") || undefined}>
                <option value="">Canal: todos</option>
                {Object.entries(SOURCE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              {canManage && (
                <span className={styles.toolbarEnd}>
                  <button
                    type="button"
                    className={q.distribute}
                    disabled={!!busy || summary!.total === 0}
                    onClick={() => {
                      const ids = [...selected];
                      const scope = ids.length ? `as ${ids.length} selecionada(s)` : `toda a fila (${Math.min(summary!.total, 200)} mais antigas)`;
                      if (window.confirm(`Distribuir ${scope} em rodízio entre quem pode receber leads agora?\n\nCada uma segue a regra do sistema: responsável do empreendimento → substituto → corretor do imóvel → rodízio.`)) {
                        void run("auto", () => autoDistributeQueue(ids.length ? ids : undefined));
                      }
                    }}
                  >
                    <Shuffle width={16} height={16} aria-hidden="true" />
                    {busy === "auto" ? "Distribuindo…" : selected.size ? `Distribuir ${selected.size} em rodízio` : "Distribuir automaticamente"}
                  </button>
                </span>
              )}
            </div>

            {items.length === 0 ? (
              <div className={styles.empty}>
                {filtered ? <Search aria-hidden="true" /> : <CheckCircle aria-hidden="true" />}
                <strong>{filtered ? "Nada encontrado na fila" : "Fila zerada"}</strong>
                <span>{filtered ? "Nenhuma oportunidade sem responsável corresponde à busca." : "Todas as oportunidades em aberto têm alguém atendendo."}</span>
                {filtered && <button type="button" className={styles.secondaryBtn} onClick={() => { setSearch(""); setParams({ search: undefined, source: undefined }); }}>Limpar busca</button>}
              </div>
            ) : (
              <>
                {canManage && (
                  <div className={q.selectAll}>
                    <label className={styles.checkLabel}>
                      <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(pageIds))} />
                      Selecionar {allSelected ? "nenhuma" : `as ${pageIds.length} desta página`}
                    </label>
                  </div>
                )}
                <ul className={q.list}>
                  {items.map((item) => {
                    const tone = waitTone(item.ageHours);
                    return (
                      <li key={item.id} className={q.item} data-selected={selected.has(item.id) || undefined}>
                        {canManage && (
                          <input className={q.check} type="checkbox" checked={selected.has(item.id)} onChange={() => toggle(item.id)} aria-label={`Selecionar ${item.user.name}`} />
                        )}
                        <span className={styles.avatar} data-tone={avatarTone(item.user.name)} aria-hidden="true">{initials(item.user.name)}</span>
                        <div className={q.who}>
                          <strong>{item.user.name}</strong>
                          <span className={q.contact}>
                            {item.user.phone && <a href={`tel:${item.user.phone.replace(/[^+\d]/g, "")}`}><Phone width={13} height={13} aria-hidden="true" />{item.user.phone}</a>}
                            {item.user.email && <a href={`mailto:${item.user.email}`}><Mail width={13} height={13} aria-hidden="true" />{item.user.email}</a>}
                          </span>
                        </div>
                        <div className={q.what}>
                          <span className={styles.truncate} title={item.listing.name}>{item.listing.name}</span>
                          <span className={styles.sub}>{OPERATION_LABELS[item.listing.operationType] ?? item.listing.operationType}{item.listing.building ? ` · ${item.listing.building.name}` : ""} · {SOURCE_LABELS[item.source] ?? item.source}</span>
                        </div>
                        <div className={q.wait} data-tone={tone} title={`Entrada ${fmtDateTime(item.createdAt)} · ${item.queueReasonLabel}`}>
                          <strong>{fmtHours(item.ageHours)}</strong>
                          <span>{item.queueReasonLabel}</span>
                        </div>
                        <div className={q.actions}>
                          {viewer!.canClaim && (
                            <button type="button" className={q.claim} disabled={!!busy} onClick={() => run(`claim:${item.id}`, () => claimFromQueue(item.id))}>
                              <UserCheck width={15} height={15} aria-hidden="true" />{busy === `claim:${item.id}` ? "Pegando…" : "Pegar"}
                            </button>
                          )}
                          {canManage && (
                            <select
                              className={q.assign}
                              aria-label={`Atribuir ${item.user.name} a`}
                              value=""
                              disabled={!!busy || eligibleAssignees.length === 0}
                              onChange={(e) => {
                                const member = assignees.find((a) => a.memberId === e.target.value);
                                if (member) void run(`assign:${item.id}`, () => assignFromQueue([item.id], member.memberId));
                              }}
                            >
                              <option value="">{busy === `assign:${item.id}` ? "Atribuindo…" : "Atribuir a…"}</option>
                              {assignees.map((a) => (
                                <option key={a.memberId} value={a.memberId} disabled={!a.eligible}>
                                  {a.name} · {a.openLeads} em aberto{a.eligible ? "" : ` (${a.ineligibleReason ?? "indisponível"})`}
                                </option>
                              ))}
                            </select>
                          )}
                          <Link className={styles.iconButton} href={`/imobiliaria/leads/${item.id}?back=${encodeURIComponent("/empresa/contatos?view=unassigned")}`} title="Abrir ficha" aria-label={`Abrir ficha de ${item.user.name}`}>
                            <ExternalLink width={16} height={16} aria-hidden="true" />
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            {queue.total > 0 && (
              <footer className={styles.footer}>
                <p role="status">{queue.total} {queue.total === 1 ? "oportunidade" : "oportunidades"}{filtered ? " neste recorte" : " na fila"} · da mais antiga para a mais nova</p>
                {totalPages > 1 && (
                  <nav className={styles.pager} aria-label="Paginação">
                    <button type="button" disabled={queue.page <= 1} onClick={() => setParams({ page: queue.page > 2 ? String(queue.page - 1) : undefined })}>← Anterior</button>
                    <span>Página {queue.page} de {totalPages}</span>
                    <button type="button" disabled={queue.page >= totalPages} onClick={() => setParams({ page: String(queue.page + 1) })}>Próxima →</button>
                  </nav>
                )}
              </footer>
            )}
          </section>
        </>
      )}

      {canManage && selected.size > 0 && (
        <div className={q.bulkBar} role="region" aria-label="Ações em lote">
          <strong>{selected.size} selecionada{selected.size === 1 ? "" : "s"}</strong>
          <select value={bulkTarget} onChange={(e) => setBulkTarget(e.target.value)} aria-label="Responsável para as selecionadas">
            <option value="">Atribuir a…</option>
            {eligibleAssignees.map((a) => <option key={a.memberId} value={a.memberId}>{a.name} · {a.openLeads} em aberto</option>)}
          </select>
          <button type="button" className={q.claim} disabled={!bulkTarget || !!busy} onClick={() => run("bulk", () => assignFromQueue([...selected], bulkTarget))}>
            {busy === "bulk" ? "Atribuindo…" : "Atribuir"}
          </button>
          <button type="button" className={q.ghost} disabled={!!busy} onClick={() => run("auto", () => autoDistributeQueue([...selected]))}>
            <Shuffle width={15} height={15} aria-hidden="true" />Rodízio
          </button>
          <button type="button" className={q.ghost} onClick={() => setSelected(new Set())} aria-label="Limpar seleção"><Xmark width={15} height={15} aria-hidden="true" /></button>
        </div>
      )}

      {toast && (
        <div className={q.toast} data-ok={toast.ok || undefined} role="status" aria-live="polite">
          {toast.ok ? <CheckCircle width={18} height={18} aria-hidden="true" /> : <UserXmark width={18} height={18} aria-hidden="true" />}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Fechar aviso"><Xmark width={14} height={14} aria-hidden="true" /></button>
        </div>
      )}
    </main>
  );
}
