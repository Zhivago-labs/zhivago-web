"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChatBubble, ExternalLink, Flag, InfoCircle, Mail, Search, User, Xmark } from "@/components/icons";
import { useChatSocket } from "@/components/chat/ChatSocketProvider";
import { ChatConversation } from "@/components/chat/ChatConversation";
import { avatarUrl, messagePreview } from "@/components/chat/chat-utils";
import { getPublicApiUrl } from "@/lib/public-api";
import { fetchMessagePage, type MessagePage } from "@/lib/chat-messages";
import type { ChatMessage, ConversationDetail, ConversationListItem } from "@/lib/chat-api";
import inbox from "@/components/whatsapp/WhatsAppInbox.module.css";
import styles from "./AdminInbox.module.css";
import { authFetch } from "@/lib/browser-token";

type Filter = "open" | "resolved" | "mine" | "all";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "open", label: "Em análise" },
  { key: "resolved", label: "Analisadas" },
  { key: "mine", label: "Minhas" },
  { key: "all", label: "Tudo" },
];

const REASON_LABELS: Record<string, string> = {
  HARASSMENT: "Assédio ou ameaça",
  SPAM: "Spam ou propaganda",
  FRAUD: "Golpe ou fraude",
  OFFENSIVE: "Conteúdo ofensivo",
  OTHER: "Outro motivo",
};

const STATUS_LABELS: Record<string, string> = { OPEN: "Em análise", RESOLVED: "Procedente", DISMISSED: "Descartada" };
const ACCOUNT_STATUS: Record<string, string> = { ACTIVE: "Ativa", SUSPENDED: "Suspensa", BANNED: "Banida" };

interface ReportsPanel {
  id: string;
  isReported: boolean;
  isClosed: boolean;
  property: { id: string; name: string; organization: { id: string; name: string } | null };
  participants: { id: string; name: string; email: string; avatar: string | null; role: string; status: string }[];
  reports: {
    id: string;
    reason: string;
    details: string | null;
    status: "OPEN" | "RESOLVED" | "DISMISSED";
    createdAt: string;
    resolvedAt: string | null;
    resolutionNote: string | null;
    reporter: { id: string; name: string; email: string };
    resolvedBy: { id: string; name: string } | null;
  }[];
}

type LoadedDetail =
  | { id: string; conversation: ConversationDetail; messages: ChatMessage[]; hasMore: boolean; error?: undefined }
  | { id: string; error: string; conversation?: undefined; messages?: undefined };

const isModerated = (c: ConversationListItem) => (c.reports?.total ?? 0) > 0 || c.isReported;
const fmt = (value: string) => new Date(value).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });

function listTime(value: string): string {
  const date = new Date(value);
  const now = new Date();
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(now) - start(date)) / 86_400_000);
  if (days <= 0) return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (days === 1) return "Ontem";
  if (days < 7) return date.toLocaleDateString("pt-BR", { weekday: "long" });
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Título da conversa para a moderação: as duas pontas ("Ana ↔ Imobiliária X"). */
function pairTitle(c: Pick<ConversationListItem, "participants">, viewerId: string | undefined): string {
  const names = c.participants.filter((p) => p.id !== viewerId).map((p) => p.name);
  return names.length ? names.join(" ↔ ") : "Conversa";
}

/**
 * Central de Conversas da administração, no mesmo formato do WhatsApp Web da imobiliária: lista,
 * conversa e painel lateral — aqui com as denúncias e as contas envolvidas. A moderação lê as
 * conversas denunciadas em tempo real (sem poder escrever nelas), encerra/reabre e resolve ou
 * descarta cada denúncia. Conversas em que o admin é participante aparecem em "Minhas".
 */
export function AdminInbox({ initialConversationId }: { initialConversationId: string | null }) {
  const { token, user, conversations, inboxError, refreshUnreadCount, socket } = useChatSocket();
  const [activeId, setActiveId] = useState<string | null>(initialConversationId);
  const [filter, setFilter] = useState<Filter>("open");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<LoadedDetail | null>(null);
  const [panel, setPanel] = useState<{ id: string; data: ReportsPanel | null } | null>(null);
  const [panelVersion, setPanelVersion] = useState(0);
  const [infoPref, setInfoPref] = useState<boolean | null>(null);
  const showInfo = infoPref ?? true;
  const toggleInfo = () => setInfoPref((prev) => (prev === null ? window.innerWidth < 1200 : !prev));
  const [resolving, setResolving] = useState<{ reportId: string; status: "RESOLVED" | "DISMISSED"; note: string; error: string | null; busy: boolean } | null>(null);

  const select = useCallback((id: string | null) => {
    setActiveId(id);
    setResolving(null);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("c", id); else url.searchParams.delete("c");
    window.history.replaceState(null, "", url.pathname + url.search);
  }, []);

  useEffect(() => { refreshUnreadCount(); }, [refreshUnreadCount]);

  const items = useMemo(() => {
    const list = conversations ?? [];
    const scoped = list.filter((c) => {
      const mine = c.participants.some((p) => p.id === user?.id);
      if (filter === "open") return (c.reports?.open ?? (c.isReported ? 1 : 0)) > 0;
      if (filter === "resolved") return isModerated(c) && (c.reports?.open ?? 0) === 0 && !c.isReported;
      if (filter === "mine") return mine;
      return mine || isModerated(c);
    });
    const q = query.trim().toLowerCase();
    if (!q) return scoped;
    return scoped.filter((c) => pairTitle(c, user?.id).toLowerCase().includes(q) || c.property.name.toLowerCase().includes(q));
  }, [conversations, filter, query, user?.id]);

  const openCount = useMemo(
    () => (conversations ?? []).filter((c) => (c.reports?.open ?? (c.isReported ? 1 : 0)) > 0).length,
    [conversations]
  );

  const activeItem = conversations?.find((c) => c.id === activeId);
  const activeMine = !!activeItem?.participants.some((p) => p.id === user?.id);

  // Conversa ativa: mensagens e permissões.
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
        setDetail(conversation && page ? { id: activeId, conversation, messages: page.messages, hasMore: page.hasMore } : { id: activeId, error: "Conversa não encontrada." });
      })
      .catch(() => { if (!ignore) setDetail({ id: activeId, error: "Erro ao carregar a conversa." }); });
    return () => { ignore = true; setDetail(null); };
  }, [activeId, token]);

  // Painel de denúncias e contas.
  useEffect(() => {
    if (!activeId || !token) return;
    let ignore = false;
    authFetch(`${getPublicApiUrl()}/admin/conversations/${activeId}/reports`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ReportsPanel | null) => { if (!ignore) setPanel({ id: activeId, data }); })
      .catch(() => { if (!ignore) setPanel({ id: activeId, data: null }); });
    return () => { ignore = true; };
  }, [activeId, token, panelVersion]);

  // Denúncia nova ou conversa encerrada/reaberta por outro admin: recarrega o painel.
  useEffect(() => {
    if (!socket) return;
    const bump = () => setPanelVersion((v) => v + 1);
    socket.on("conversationUpdated", bump);
    socket.on("conversationReported", bump);
    return () => { socket.off("conversationUpdated", bump); socket.off("conversationReported", bump); };
  }, [socket]);

  const submitResolution = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!resolving || !token || resolving.busy) return;
    setResolving({ ...resolving, busy: true, error: null });
    try {
      const res = await authFetch(`${getPublicApiUrl()}/admin/reports/${resolving.reportId}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status: resolving.status, ...(resolving.note.trim() ? { note: resolving.note.trim() } : {}) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setResolving({ ...resolving, busy: false, error: typeof data?.error === "string" ? data.error : "Não foi possível registrar a análise." });
        return;
      }
      setResolving(null);
      setPanelVersion((v) => v + 1);
      refreshUnreadCount();
    } catch {
      setResolving({ ...resolving, busy: false, error: "Não foi possível conectar ao servidor." });
    }
  };

  const currentDetail = detail && detail.id === activeId ? detail : null;
  const currentPanel = panel && panel.id === activeId ? panel.data : null;
  const title = activeItem ? pairTitle(activeItem, user?.id) : "";

  return (
    <div className={styles.frame}>
      <div className={inbox.app} data-chat-open={activeId ? "" : undefined} data-info-open={activeId && showInfo ? "" : undefined} data-info-default={infoPref === null ? "" : undefined}>
        <aside className={inbox.sidebar} aria-label="Conversas">
          <header className={inbox.sideHead}>
            <h1>Conversas</h1>
            <span className={inbox.company}>{openCount ? `${openCount} em análise` : "Moderação"}</span>
          </header>
          <div className={inbox.searchBar}>
            <label className={inbox.search}>
              <Search width={16} height={16} aria-hidden="true" />
              <input type="search" placeholder="Pesquisar pessoa ou imóvel" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Pesquisar conversas" />
              {query && <button type="button" onClick={() => setQuery("")} aria-label="Limpar pesquisa"><Xmark width={14} height={14} /></button>}
            </label>
          </div>
          <div className={inbox.filters} role="group" aria-label="Filtrar conversas">
            {FILTERS.map(({ key, label }) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label}{key === "open" && openCount > 0 ? <span>{openCount}</span> : null}
              </button>
            ))}
          </div>

          <div className={inbox.list}>
            {inboxError ? (
              <p className={inbox.listNote} role="alert">Não foi possível carregar as conversas. <button type="button" onClick={refreshUnreadCount}>Tentar novamente</button></p>
            ) : conversations === null ? (
              <div aria-busy="true">{[1, 2, 3, 4].map((i) => <div key={i} className={inbox.skeletonRow}><i /><div><b /><b /></div></div>)}</div>
            ) : items.length === 0 ? (
              <p className={inbox.listNote}>
                {query ? `Nenhuma conversa com “${query}”.`
                  : filter === "open" ? "Nenhuma denúncia em análise. Quando alguém denunciar uma conversa, ela aparece aqui na hora."
                    : filter === "mine" ? "Você ainda não participa de nenhuma conversa."
                      : "Nenhuma conversa por aqui."}
              </p>
            ) : (
              <ul>
                {items.map((c) => {
                  const last = c.messages[0];
                  const mine = c.participants.some((p) => p.id === user?.id);
                  const unread = mine ? c._count?.messages ?? 0 : 0;
                  const open = c.reports?.open ?? (c.isReported ? 1 : 0);
                  const person = c.participants.find((p) => p.id !== user?.id);
                  return (
                    <li key={c.id}>
                      <button type="button" className={inbox.row} aria-current={c.id === activeId || undefined} onClick={() => select(c.id)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={avatarUrl(person?.name, person?.avatar)} alt="" className={inbox.avatar} />
                        <span className={inbox.rowBody}>
                          <span className={inbox.rowTop}>
                            <strong>{pairTitle(c, user?.id)}</strong>
                            {last && <time data-unread={unread > 0 || undefined}>{listTime(last.createdAt)}</time>}
                          </span>
                          <span className={inbox.rowBottom}>
                            <span className={inbox.preview}>{last ? messagePreview(last, user?.id) : "Nenhuma mensagem ainda"}</span>
                            {unread > 0 && <span className={inbox.unread}>{unread > 99 ? "99+" : unread}</span>}
                          </span>
                          <span className={inbox.rowTags}>
                            <span className={inbox.tagProperty}>{c.property.name}</span>
                            {open > 0 && <span className={styles.tagReport}><Flag size={11} /> {open > 1 ? `${open} denúncias` : "Denúncia"}</span>}
                            {open === 0 && isModerated(c) && <span className={styles.tagResolved}>Analisada</span>}
                            {c.isClosed && <span className={inbox.tagClosed}>Encerrada</span>}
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

        <section className={inbox.chat} aria-label={activeId ? `Conversa ${title}` : "Nenhuma conversa aberta"}>
          {!activeId ? (
            <div className={inbox.welcome}>
              <span className={inbox.welcomeIcon}><ChatBubble width={44} height={44} aria-hidden="true" /></span>
              <h2>Central de Conversas</h2>
              <p>As conversas denunciadas pelos usuários aparecem aqui. Você lê tudo em tempo real, encerra a conversa se for preciso e registra a análise de cada denúncia no painel ao lado.</p>
              <small>A outra parte não é avisada da denúncia. Você não escreve em conversas de terceiros.</small>
            </div>
          ) : (
            <>
              <header className={inbox.chatHead}>
                <button type="button" className={inbox.back} onClick={() => select(null)} aria-label="Voltar para a lista"><ArrowLeft width={20} height={20} /></button>
                <button type="button" className={inbox.chatIdentity} onClick={toggleInfo} aria-controls="admin-info">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={avatarUrl(activeItem?.participants[0]?.name, activeItem?.participants[0]?.avatar)} alt="" className={inbox.avatarSm} />
                  <span>
                    <strong>{title}</strong>
                    <small>{activeItem?.property.name}{activeMine ? "" : " · leitura da moderação"}</small>
                  </span>
                </button>
                <div className={inbox.chatActions}>
                  <button type="button" className={inbox.headIcon} data-active={infoPref ?? undefined} onClick={toggleInfo} title="Denúncias e contas" aria-label="Denúncias e contas">
                    <InfoCircle width={20} height={20} />
                  </button>
                </div>
              </header>
              <div className={inbox.chatBody}>
                {!currentDetail || !user || !token ? (
                  <div className={inbox.chatLoading} aria-busy="true"><span /><span /><span /></div>
                ) : !currentDetail.conversation ? (
                  <div className={inbox.chatError} role="alert"><p>{currentDetail.error}</p><button type="button" onClick={() => select(null)}>Voltar para a lista</button></div>
                ) : (
                  <ChatConversation
                    key={currentDetail.id}
                    conversation={currentDetail.conversation}
                    initialMessages={currentDetail.messages}
                    initialHasMore={currentDetail.hasMore}
                    token={token}
                    currentUser={{ id: user.id, role: user.role ?? "ADMIN", name: user.name ?? "Administração" }}
                    skin="whatsapp"
                  />
                )}
              </div>
            </>
          )}
        </section>

        {activeId && showInfo && (
          <aside id="admin-info" className={inbox.info} aria-label="Denúncias e contas">
            <header className={inbox.infoHead}>
              <button type="button" onClick={() => setInfoPref(false)} aria-label="Fechar painel"><Xmark width={18} height={18} /></button>
              <h2>Denúncias e contas</h2>
            </header>
            <div className={inbox.infoBody}>
              {!currentPanel ? (
                <div className={inbox.infoCard} aria-busy="true"><p className={inbox.muted}>Carregando…</p></div>
              ) : (
                <>
                  <section className={inbox.infoCard}>
                    <h3>Denúncias</h3>
                    {currentPanel.reports.length === 0 ? (
                      <p className={inbox.muted}>Esta conversa não tem denúncias.</p>
                    ) : (
                      <ul className={styles.reports}>
                        {currentPanel.reports.map((r) => (
                          <li key={r.id} className={styles.report} data-status={r.status}>
                            <div className={styles.reportTop}>
                              <strong>{REASON_LABELS[r.reason] ?? r.reason}</strong>
                              <span className={styles.reportStatus} data-status={r.status}>{STATUS_LABELS[r.status] ?? r.status}</span>
                            </div>
                            <p className={styles.reportMeta}>Por {r.reporter.name} · {fmt(r.createdAt)}</p>
                            {r.details && <p className={styles.reportDetails}>“{r.details}”</p>}
                            {r.status !== "OPEN" && (
                              <p className={styles.reportMeta}>
                                {r.resolvedBy ? `Analisada por ${r.resolvedBy.name}` : "Analisada"}{r.resolvedAt ? ` · ${fmt(r.resolvedAt)}` : ""}
                                {r.resolutionNote ? ` — ${r.resolutionNote}` : ""}
                              </p>
                            )}
                            {r.status === "OPEN" && (resolving?.reportId === r.id ? (
                              <form className={styles.resolveForm} onSubmit={submitResolution}>
                                <label htmlFor={`note-${r.id}`}>
                                  {resolving.status === "RESOLVED" ? "Procedente — o que foi feito?" : "Descartar — por quê?"} (opcional)
                                </label>
                                <textarea id={`note-${r.id}`} rows={3} maxLength={1000} value={resolving.note}
                                  onChange={(e) => setResolving({ ...resolving, note: e.target.value })} />
                                {resolving.error && <p className={styles.error} role="alert">{resolving.error}</p>}
                                <div className={styles.resolveActions}>
                                  <button type="button" onClick={() => setResolving(null)} disabled={resolving.busy}>Cancelar</button>
                                  <button type="submit" className={styles.primary} disabled={resolving.busy}>{resolving.busy ? "Salvando…" : "Confirmar"}</button>
                                </div>
                              </form>
                            ) : (
                              <div className={styles.resolveActions}>
                                <button type="button" onClick={() => setResolving({ reportId: r.id, status: "DISMISSED", note: "", error: null, busy: false })}>Descartar</button>
                                <button type="button" className={styles.primary} onClick={() => setResolving({ reportId: r.id, status: "RESOLVED", note: "", error: null, busy: false })}>Procedente</button>
                              </div>
                            ))}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className={inbox.muted}>Para impedir novas mensagens, use o cadeado no topo da conversa. Só a administração reabre.</p>
                  </section>

                  <section className={inbox.infoCard}>
                    <h3>Contas envolvidas</h3>
                    <ul className={inbox.facts}>
                      {currentPanel.participants.map((p) => (
                        <li key={p.id} className={styles.person}>
                          <User width={16} height={16} aria-hidden="true" />
                          <span className={styles.personText}>
                            <strong>{p.name}{p.role === "ADMIN" ? " (admin)" : ""}</strong>
                            <span><Mail width={12} height={12} aria-hidden="true" /> {p.email}</span>
                            <span>Conta {ACCOUNT_STATUS[p.status]?.toLowerCase() ?? p.status}</span>
                          </span>
                          <Link href={`/admin?view=users&q=${encodeURIComponent(p.email)}`} className={styles.personLink}>Gerenciar</Link>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section className={inbox.infoCard}>
                    <h3>Imóvel</h3>
                    <p className={inbox.oppListing}>
                      <strong>{currentPanel.property.name}</strong>
                      {currentPanel.property.organization && <span>{currentPanel.property.organization.name}</span>}
                    </p>
                    <Link className={inbox.infoButton} href={`/admin?view=moderation&status=ALL&q=${encodeURIComponent(currentPanel.property.id)}`}>
                      <ExternalLink width={15} height={15} aria-hidden="true" /> Ver na moderação de anúncios
                    </Link>
                  </section>
                </>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
