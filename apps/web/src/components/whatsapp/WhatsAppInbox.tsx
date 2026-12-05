"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LeadDetail, LeadStatus } from "@zhivago/shared";
import { ArrowLeft, ChatBubble, ExternalLink, InfoCircle, Mail, Phone, Search, User, Xmark } from "@/components/icons";
import { useChatSocket } from "@/components/chat/ChatSocketProvider";
import { ChatConversation } from "@/components/chat/ChatConversation";
import { avatarUrl, messagePreview } from "@/components/chat/chat-utils";
import { getPublicApiUrl } from "@/lib/public-api";
import { fetchMessagePage, type MessagePage } from "@/lib/chat-messages";
import type { ChatMessage, ConversationDetail, ConversationListItem } from "@/lib/chat-api";
import { LeadStatusSelect } from "@/components/dashboard/LeadStatusSelect";
import { SlaBadge } from "@/components/dashboard/SlaBadge";
import { OPERATION_LABELS } from "@/lib/leads-api";
import { STAGE_LABELS, STAGE_TONES, fmtDateTime } from "@/components/workspace/workspace-ui";
import styles from "./WhatsAppInbox.module.css";
import { authFetch } from "@/lib/browser-token";

type Filter = "all" | "unread" | "organization" | "personal";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Tudo" },
  { key: "unread", label: "Não lidas" },
  { key: "organization", label: "Atendimento" },
  { key: "personal", label: "Pessoais" },
];

type LoadedDetail =
  | { id: string; conversation: ConversationDetail; messages: ChatMessage[]; hasMore: boolean; error?: undefined }
  | { id: string; error: string; conversation?: undefined; messages?: undefined };

/**
 * Com quem é a conversa. No atendimento da imobiliária a conversa pode ter cliente, corretor e
 * gestor: o "contato" é sempre o cliente da oportunidade, não o colega de equipe.
 */
function counterpart<P extends { id: string }>(participants: P[], item: Pick<ConversationListItem, "lead"> | undefined, viewerId: string | undefined): P | undefined {
  const customerId = item?.lead?.userId;
  return (customerId ? participants.find((p) => p.id === customerId) : undefined) ?? participants.find((p) => p.id !== viewerId);
}

/** Hora no estilo WhatsApp: hoje = 14:32, ontem = "Ontem", na semana = dia, depois = data. */
function listTime(value: string): string {
  const date = new Date(value);
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (days === 1) return "Ontem";
  if (days < 7) return date.toLocaleDateString("pt-BR", { weekday: "long" });
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function Ticks({ read }: { read: boolean }) {
  return (
    <svg className={styles.ticks} data-read={read || undefined} viewBox="0 0 16 11" width="16" height="11" aria-label={read ? "Visualizada" : "Enviada"}>
      <path d="M11.07.65 4.9 6.82 2.4 4.32 1.33 5.39 4.9 8.96l7.24-7.24L11.07.65Z" fill="currentColor" />
      <path d="M14.67.65 8.5 6.82l-.73-.73-1.07 1.07 1.8 1.8 7.24-7.24L14.67.65Z" fill="currentColor" />
    </svg>
  );
}

const onlyDigits = (phone: string) => phone.replace(/\D/g, "");
const waLink = (phone: string) => {
  const digits = onlyDigits(phone);
  return `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}`;
};

/**
 * Central de Conversas da imobiliária, no formato do WhatsApp Web: lista à esquerda, conversa ao
 * centro e, à direita, os dados do contato e da oportunidade no CRM. Só para membros de
 * imobiliária — clientes e anunciantes comuns seguem com a gaveta de chat de sempre.
 */
export function WhatsAppInbox({ initialConversationId, companyName }: { initialConversationId: string | null; companyName: string }) {
  const { token, user, conversations, inboxError, refreshUnreadCount, socket } = useChatSocket();
  const [activeId, setActiveId] = useState<string | null>(initialConversationId);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<LoadedDetail | null>(null);
  // Painel de dados: aberto por padrão no desktop; em telas estreitas o padrão é fechado (via CSS,
  // sem depender da largura no servidor). Depois do 1º clique vale a escolha da pessoa.
  const [infoPref, setInfoPref] = useState<boolean | null>(null);
  const showInfo = infoPref ?? true;
  const toggleInfo = () => setInfoPref((prev) => (prev === null ? window.innerWidth < 1200 : !prev));
  const [syncedInitial, setSyncedInitial] = useState(initialConversationId);
  const [lead, setLead] = useState<{ id: string; data: LeadDetail | null } | null>(null);
  const [leadVersion, setLeadVersion] = useState(0);

  // A conversa ativa fica na URL (?c=) — link direto e "voltar" do navegador funcionam.
  const select = useCallback((id: string | null) => {
    setActiveId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("c", id); else url.searchParams.delete("c");
    window.history.replaceState(null, "", url.pathname + url.search);
  }, []);

  useEffect(() => { refreshUnreadCount(); }, [refreshUnreadCount]);
  // Outra tela pediu para abrir uma conversa (?c= mudou com esta tela já aberta).
  if (initialConversationId !== syncedInitial) {
    setSyncedInitial(initialConversationId);
    if (initialConversationId) setActiveId(initialConversationId);
  }

  const items = useMemo(() => {
    const list = conversations ?? [];
    const scoped = list.filter((c) =>
      filter === "all" ? true
        : filter === "unread" ? (c._count?.messages ?? 0) > 0
          : filter === "organization" ? c.inboxScope === "organization"
            : c.inboxScope !== "organization");
    const q = query.trim().toLowerCase();
    if (!q) return scoped;
    return scoped.filter((c) => {
      const other = counterpart(c.participants, c, user?.id);
      return other?.name.toLowerCase().includes(q) || c.property.name.toLowerCase().includes(q);
    });
  }, [conversations, filter, query, user?.id]);

  const counts = useMemo(() => {
    const list = conversations ?? [];
    return {
      unread: list.filter((c) => (c._count?.messages ?? 0) > 0).length,
      organization: list.filter((c) => c.inboxScope === "organization" && (c._count?.messages ?? 0) > 0).length,
      personal: list.filter((c) => c.inboxScope !== "organization" && (c._count?.messages ?? 0) > 0).length,
    };
  }, [conversations]);

  const activeItem: ConversationListItem | undefined = conversations?.find((c) => c.id === activeId);

  // Conversa ativa: mensagens e permissões, recarregadas a cada troca.
  useEffect(() => {
    if (!activeId || !token) return;
    let ignore = false;
    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      authFetch(`${getPublicApiUrl()}/conversations/${activeId}`, { headers }).then((r) => (r.ok ? r.json() : null)),
      fetchMessagePage(getPublicApiUrl(), token, activeId),
    ])
      .then(([conversation, page]: [ConversationDetail | null, MessagePage | null]) => {
        if (ignore) return;
        setDetail(conversation && page ? { id: activeId, conversation, messages: page.messages, hasMore: page.hasMore } : { id: activeId, error: "Conversa não encontrada ou sem acesso." });
      })
      .catch(() => { if (!ignore) setDetail({ id: activeId, error: "Erro ao carregar a conversa." }); });
    return () => { ignore = true; setDetail(null); };
  }, [activeId, token]);

  // Dados do CRM (só conversas corporativas trazem o vínculo com o lead). Se a conversa ainda não
  // está na lista (link direto), o vínculo vem dos detalhes da conversa.
  const detailConversation = detail && detail.id === activeId ? detail.conversation : null;
  const leadId = activeItem?.lead?.id ?? detailConversation?.leadId ?? null;
  useEffect(() => {
    if (!leadId || !token) return;
    let ignore = false;
    authFetch(`${getPublicApiUrl()}/leads/${leadId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: LeadDetail | null) => { if (!ignore) setLead({ id: leadId, data }); })
      .catch(() => { if (!ignore) setLead({ id: leadId, data: null }); });
    return () => { ignore = true; };
  }, [leadId, token, leadVersion]);

  // Etapa mudou por outro lado (ex.: proposta aceita no chat): recarrega o painel.
  useEffect(() => {
    if (!socket) return;
    const bump = () => setLeadVersion((v) => v + 1);
    socket.on("conversationUpdated", bump);
    return () => { socket.off("conversationUpdated", bump); };
  }, [socket]);

  const currentDetail = detail && detail.id === activeId ? detail : null;
  const currentLead = lead && lead.id === leadId ? lead.data : null;
  const participants = currentDetail?.conversation?.participants ?? activeItem?.participants ?? [];
  const customerId = activeItem?.lead?.userId ?? currentDetail?.conversation?.customerId ?? null;
  const other = (customerId ? participants.find((p) => p.id === customerId) : undefined) ?? counterpart(participants, activeItem, user?.id);
  const isTeamView = currentDetail?.conversation?.viewerMode === "team" || activeItem?.viewerMode === "team";
  const title = other?.name ?? (activeItem ? "Aguardando atendimento" : "");
  const subtitle = activeItem
    ? `${activeItem.property.name}${activeItem.lead ? ` · ${STAGE_LABELS[activeItem.lead.status] ?? activeItem.lead.status}` : activeItem.inboxScope === "organization" ? "" : " · pessoal"}${isTeamView ? " · acompanhando (só leitura)" : ""}`
    : currentDetail?.conversation
      ? `${currentDetail.conversation.property.name}${isTeamView ? " · acompanhando (só leitura)" : ""}`
      : "";

  return (
    <div className={styles.app} data-chat-open={activeId ? "" : undefined} data-info-open={activeId && showInfo ? "" : undefined} data-info-default={infoPref === null ? "" : undefined}>
      {/* ─── Lista de conversas ─── */}
      <aside className={styles.sidebar} aria-label="Conversas">
        <header className={styles.sideHead}>
          <h1>Conversas</h1>
          <span className={styles.company} title={companyName}>{companyName}</span>
        </header>
        <div className={styles.searchBar}>
          <label className={styles.search}>
            <Search width={16} height={16} aria-hidden="true" />
            <input type="search" placeholder="Pesquisar pessoa ou imóvel" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Pesquisar conversas" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Limpar pesquisa"><Xmark width={14} height={14} /></button>}
          </label>
        </div>
        <div className={styles.filters} role="group" aria-label="Filtrar conversas">
          {FILTERS.map(({ key, label }) => {
            const n = key === "all" ? 0 : counts[key];
            return (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label}{n > 0 ? <span>{n}</span> : null}
              </button>
            );
          })}
        </div>

        <div className={styles.list}>
          {inboxError ? (
            <p className={styles.listNote} role="alert">Não foi possível carregar as conversas. <button type="button" onClick={refreshUnreadCount}>Tentar novamente</button></p>
          ) : conversations === null ? (
            <div aria-busy="true">{[1, 2, 3, 4, 5].map((i) => <div key={i} className={styles.skeletonRow}><i /><div><b /><b /></div></div>)}</div>
          ) : items.length === 0 ? (
            <p className={styles.listNote}>
              {query ? `Nenhuma conversa com “${query}”.` : filter === "unread" ? "Nenhuma conversa não lida." : "Nenhuma conversa por aqui ainda. Os atendimentos aparecem quando um cliente escreve sobre um imóvel da imobiliária."}
            </p>
          ) : (
            <ul>
              {items.map((c) => {
                const person = counterpart(c.participants, c, user?.id);
                const last = c.messages[0];
                const unread = c._count?.messages ?? 0;
                const mine = last && last.senderId === user?.id;
                return (
                  <li key={c.id}>
                    <button type="button" className={styles.row} aria-current={c.id === activeId || undefined} onClick={() => select(c.id)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={avatarUrl(person?.name, person?.avatar)} alt="" className={styles.avatar} />
                      <span className={styles.rowBody}>
                        <span className={styles.rowTop}>
                          <strong>{person?.name ?? "Aguardando atendimento"}</strong>
                          {last && <time data-unread={unread > 0 || undefined}>{listTime(last.createdAt)}</time>}
                        </span>
                        <span className={styles.rowBottom}>
                          <span className={styles.preview}>
                            {mine && <Ticks read={last.isRead} />}
                            {last ? messagePreview(last, user?.id).replace(/^Você: /, "") : "Nenhuma mensagem ainda"}
                          </span>
                          {unread > 0 && <span className={styles.unread} aria-label={`${unread} não lidas`}>{unread > 99 ? "99+" : unread}</span>}
                        </span>
                        <span className={styles.rowTags}>
                          <span className={styles.tagProperty}>{c.property.name}</span>
                          {c.lead && <span className={styles.tagStage} data-tone={STAGE_TONES[c.lead.status] ?? "slate"}>{STAGE_LABELS[c.lead.status] ?? c.lead.status}</span>}
                          {c.inboxScope !== "organization" && <span className={styles.tagPersonal}>Pessoal</span>}
                          {c.viewerMode === "team" && (
                            <span className={styles.tagTeam} title={`Atendimento da equipe — responsável: ${c.responsibleName ?? "ninguém ainda"}. Você acompanha sem responder.`}>
                              Equipe · {c.responsibleName ?? "sem responsável"}
                            </span>
                          )}
                          {c.isClosed && <span className={styles.tagClosed}>Encerrada</span>}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* ─── Conversa ─── */}
      <section className={styles.chat} aria-label={activeId ? `Conversa com ${title}` : "Nenhuma conversa aberta"}>
        {!activeId ? (
          <div className={styles.welcome}>
            <span className={styles.welcomeIcon}><ChatBubble width={44} height={44} aria-hidden="true" /></span>
            <h2>Conversas da {companyName}</h2>
            <p>Escolha uma conversa à esquerda para responder. As conversas de atendimento mostram, ao lado, a etapa da oportunidade, quem é o responsável e os dados do cliente.</p>
            <small>As mensagens chegam em tempo real enquanto esta tela está aberta.</small>
          </div>
        ) : (
          <>
            <header className={styles.chatHead}>
              <button type="button" className={styles.back} onClick={() => select(null)} aria-label="Voltar para a lista"><ArrowLeft width={20} height={20} /></button>
              <button type="button" className={styles.chatIdentity} onClick={toggleInfo} aria-controls="wa-info">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatarUrl(other?.name, other?.avatar)} alt="" className={styles.avatarSm} />
                <span>
                  <strong>{title}</strong>
                  <small>{subtitle}</small>
                </span>
              </button>
              <div className={styles.chatActions}>
                {leadId && (
                  <Link href={`/imobiliaria/leads/${leadId}?back=${encodeURIComponent(`/empresa/mensagens?c=${activeId}`)}`} className={styles.headIcon} title="Abrir ficha da oportunidade" aria-label="Abrir ficha da oportunidade">
                    <ExternalLink width={19} height={19} />
                  </Link>
                )}
                <button type="button" className={styles.headIcon} data-active={infoPref ?? undefined} onClick={toggleInfo} title="Dados do contato" aria-label="Dados do contato">
                  <InfoCircle width={20} height={20} />
                </button>
              </div>
            </header>
            <div className={styles.chatBody}>
              {!currentDetail || !user || !token ? (
                <div className={styles.chatLoading} aria-busy="true"><span /><span /><span /></div>
              ) : !currentDetail.conversation ? (
                <div className={styles.chatError} role="alert"><p>{currentDetail.error}</p><button type="button" onClick={() => select(null)}>Voltar para a lista</button></div>
              ) : (
                <ChatConversation
                  key={currentDetail.id}
                  conversation={currentDetail.conversation}
                  initialMessages={currentDetail.messages}
                  initialHasMore={currentDetail.hasMore}
                  token={token}
                  currentUser={{ id: user.id, role: user.role ?? "USER", name: user.name ?? "Usuário" }}
                  skin="whatsapp"
                  counterpartId={customerId}
                />
              )}
            </div>
          </>
        )}
      </section>

      {/* ─── Dados do contato / oportunidade ─── */}
      {activeId && showInfo && (
        <aside id="wa-info" className={styles.info} aria-label="Dados do contato">
          <header className={styles.infoHead}>
            <button type="button" onClick={() => setInfoPref(false)} aria-label="Fechar dados do contato"><Xmark width={18} height={18} /></button>
            <h2>Dados do contato</h2>
          </header>
          <div className={styles.infoBody}>
            <div className={styles.profile}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatarUrl(other?.name, other?.avatar)} alt="" />
              <strong>{title}</strong>
              {currentLead?.user.phone && <span>{currentLead.user.phone}</span>}
            </div>

            {currentLead ? (
              <>
                <section className={styles.infoCard}>
                  <h3>Contato</h3>
                  <ul className={styles.facts}>
                    {currentLead.user.phone && (
                      <li><Phone width={16} height={16} aria-hidden="true" /><a href={`tel:${currentLead.user.phone.replace(/[^+\d]/g, "")}`}>{currentLead.user.phone}</a>
                        <a className={styles.waLink} href={waLink(currentLead.user.phone)} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
                    )}
                    <li><Mail width={16} height={16} aria-hidden="true" /><a href={`mailto:${currentLead.user.email}`}>{currentLead.user.email}</a></li>
                    <li><User width={16} height={16} aria-hidden="true" /><Link href={`/empresa/contatos?pessoa=${currentLead.user.id}`}>Ver pessoa em Contatos</Link></li>
                  </ul>
                </section>
                <section className={styles.infoCard}>
                  <h3>Oportunidade</h3>
                  <p className={styles.oppListing}>
                    <strong>{currentLead.listing.name}</strong>
                    <span>{OPERATION_LABELS[currentLead.listing.operationType] ?? currentLead.listing.operationType}{currentLead.listing.building ? ` · ${currentLead.listing.building.name}` : ""}</span>
                  </p>
                  <div className={styles.oppRow}><span>Etapa</span><LeadStatusSelect key={`${currentLead.id}:${currentLead.status}`} leadId={currentLead.id} currentStatus={currentLead.status as LeadStatus} label="Etapa" /></div>
                  <div className={styles.oppRow}><span>Primeira resposta</span><SlaBadge status={currentLead.slaStatus} hideOnTime={false} /></div>
                  <div className={styles.oppRow}><span>Responsável</span><strong>{currentResponsible(currentLead)}</strong></div>
                  <div className={styles.oppRow}><span>Como chegou</span><span>{currentLead.routing.label}</span></div>
                  {nextTask(currentLead) && <div className={styles.oppRow}><span>Próxima tarefa</span><span>{nextTask(currentLead)}</span></div>}
                  <Link className={styles.infoButton} href={`/imobiliaria/leads/${currentLead.id}?back=${encodeURIComponent(`/empresa/mensagens?c=${activeId}`)}`}>
                    Abrir ficha completa
                  </Link>
                </section>
              </>
            ) : activeItem?.lead ? (
              <div className={styles.infoCard} aria-busy="true"><p className={styles.muted}>Carregando dados da oportunidade…</p></div>
            ) : (
              <section className={styles.infoCard}>
                <h3>Imóvel</h3>
                <p className={styles.oppListing}><strong>{activeItem?.property.name}</strong></p>
                <p className={styles.muted}>{activeItem?.inboxScope === "organization" ? "Sem oportunidade vinculada." : "Conversa pessoal: não entra no CRM da imobiliária."}</p>
                {activeItem && <Link className={styles.infoButton} href={`/imovel/${activeItem.propertyId}`}>Ver anúncio</Link>}
              </section>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

function currentResponsible(lead: LeadDetail): string {
  const open = lead.assignmentHistory.find((a) => !a.unassignedAt);
  return open ? open.broker?.user?.name ?? "Atribuído" : "Sem responsável";
}

function nextTask(lead: LeadDetail): string | null {
  const task = lead.tasks.filter((t) => !t.completedAt).sort((a, b) => (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9"))[0];
  return task ? `${task.title}${task.dueAt ? ` · ${fmtDateTime(task.dueAt)}` : ""}` : null;
}
