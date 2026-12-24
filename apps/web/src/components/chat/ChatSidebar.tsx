"use client";

import { useEffect, useState, Suspense, useMemo } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { X, ArrowLeft, MessageCircle, Search, Building2 } from "@/components/icons";
import { useChatSocket } from "./ChatSocketProvider";
import { ChatConversation } from "./ChatConversation";
import { avatarUrl, messagePreview } from "./chat-utils";
import { getPublicApiUrl } from "@/lib/public-api";
import { fetchMessagePage, type MessagePage } from "@/lib/chat-messages";
import type { ConversationDetail, ChatMessage } from "@/lib/chat-api";
import { inboxItems, inboxLabels, unreadMessages, type InboxFilter } from "@/lib/chat-inbox";
import styles from "./ChatSidebar.module.css";
import { authFetch } from "@/lib/browser-token";

function formatTime(value: string): string {
  const date = new Date(value);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  if (isToday) {
    return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

function ChatParamListener() {
  const searchParams = useSearchParams();
  const { openSidebar, isAgencyMember } = useChatSocket();

  useEffect(() => {
    const openChatParam = searchParams.get("openChat");
    // Espera saber se é imobiliária: o destino (gaveta ou central de Conversas) depende disso.
    if (openChatParam && isAgencyMember !== null) {
      const filter = window.location.pathname === "/empresa/mensagens" ? "organization" : undefined;
      openSidebar(openChatParam === "true" ? undefined : openChatParam, filter);
      // Limpa a URL silenciosamente sem causar reload nem re-render na aplicação
      const url = new URL(window.location.href);
      url.searchParams.delete("openChat");
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  }, [searchParams, openSidebar, isAgencyMember]);

  return null;
}

/** Entrar e voltar para a mesma página (com os filtros da busca, se houver). */
function LoginLink({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const next = query ? `${pathname}?${query}` : pathname;
  return <Link href={`/login?next=${encodeURIComponent(next)}`} className={styles.loginButton} onClick={onNavigate}>Entrar</Link>;
}

function ListSkeleton() {
  return (
    <div className={styles.skeletonContainer}>
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className={styles.skeletonItem}>
          <div className={styles.skeletonAvatar} />
          <div className={styles.skeletonContent}>
            <div className={styles.skeletonLineTop} />
            <div className={styles.skeletonLineBottom} />
          </div>
        </div>
      ))}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className={styles.detailSkeletonContainer}>
      <div className={styles.detailSkeletonHeader} />
      <div className={styles.detailSkeletonBubbles}>
        <div className={`${styles.skeletonBubble} ${styles.left}`} />
        <div className={`${styles.skeletonBubble} ${styles.right}`} />
        <div className={`${styles.skeletonBubble} ${styles.left}`} />
      </div>
    </div>
  );
}

/**
 * Conversa carregada, sempre junto do id que foi pedido. A tela de detalhe só aparece quando o
 * `id` bate com a conversa ativa — antes a conversa anterior continuava montada durante a troca e,
 * como o componente não era remontado, seguia mostrando as mensagens antigas (ou da conversa
 * errada) mesmo depois de os dados novos chegarem.
 */
type LoadedDetail =
  | { id: string; conversation: ConversationDetail; messages: ChatMessage[]; hasMore: boolean; error?: undefined }
  | { id: string; error: string; conversation?: undefined; messages?: undefined };

export function ChatSidebar() {
  const {
    isSidebarOpen,
    activeConversationId: requestedId,
    token,
    user,
    closeSidebar,
    selectConversation,
    conversations, inboxFilter, setInboxFilter, defaultInbox, refreshUnreadCount, inboxError,
    isAgencyMember,
  } = useChatSocket();

  const scoped = useMemo(() => inboxItems(conversations ?? [], inboxFilter), [conversations, inboxFilter]);
  const activeConversationId = inboxFilter === "all" || scoped.some(c => c.id === requestedId) ? requestedId : null;
  const [detail, setDetail] = useState<LoadedDetail | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (isSidebarOpen) refreshUnreadCount();
  }, [isSidebarOpen, requestedId, refreshUnreadCount]);

  // Detalhe da conversa ativa: busca de novo a cada abertura da sidebar e a cada troca de
  // conversa. O cleanup descarta o que estava carregado, então a tela mostra o skeleton em vez da
  // conversa anterior enquanto a nova chega.
  useEffect(() => {
    if (!isSidebarOpen || !activeConversationId || !token) return;

    let ignore = false;
    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      authFetch(`${getPublicApiUrl()}/conversations/${activeConversationId}`, { headers }).then((res) =>
        res.ok ? res.json() : null
      ),
      fetchMessagePage(getPublicApiUrl(), token, activeConversationId),
    ])
      .then(([conversation, page]: [ConversationDetail | null, MessagePage | null]) => {
        if (ignore) return;
        if (!conversation || !page) {
          setDetail({ id: activeConversationId, error: "Conversa não encontrada." });
        } else {
          setDetail({ id: activeConversationId, conversation, messages: page.messages, hasMore: page.hasMore });
        }
      })
      .catch(() => {
        if (!ignore) setDetail({ id: activeConversationId, error: "Erro ao carregar a conversa." });
      });

    return () => {
      ignore = true;
      setDetail(null);
    };
  }, [isSidebarOpen, activeConversationId, token]);

  // Atalho ESC para fechar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSidebarOpen) {
        closeSidebar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSidebarOpen, closeSidebar]);

  // Filtro de busca na lista de conversas
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return scoped;
    const q = searchQuery.toLowerCase();
    return scoped.filter((c) => {
      const other = c.participants.find((p) => p.id === c.lead?.userId) ?? c.participants.find((p) => p.id !== user?.id);
      const nameMatch = other?.name?.toLowerCase().includes(q);
      const propMatch = c.property?.name?.toLowerCase().includes(q);
      return nameMatch || propMatch;
    });
  }, [scoped, searchQuery, user?.id]);

  const currentDetail = detail && detail.id === activeConversationId ? detail : null;
  const activeConversation = currentDetail?.conversation ?? null;
  const activeOther = activeConversation?.participants.find((p) => p.id !== user?.id);

  return (
    <>
      {/* O ouvinte de parâmetro de URL deve ficar sempre montado */}
      <Suspense fallback={null}>
        <ChatParamListener />
      </Suspense>

      {isSidebarOpen && !isAgencyMember && (
        <div className={styles.overlay} onClick={closeSidebar}>
          <aside className={styles.drawer} onClick={(e) => e.stopPropagation()} aria-label="Mensagens">
            {/* Cabeçalho da Sidebar */}
            <header className={styles.header}>
              <div className={styles.headerLeft}>
                {activeConversationId && (
                  <button
                    type="button"
                    className={styles.backButton}
                    onClick={() => selectConversation(null)}
                    title="Voltar às conversas"
                  >
                    <ArrowLeft size={18} />
                  </button>
                )}
                {activeConversationId && activeConversation && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl(activeOther?.name, activeOther?.avatar)}
                    alt=""
                    className={styles.headerAvatar}
                  />
                )}
                <div className={styles.headerTitleGroup}>
                  <h2 className={styles.title}>
                    {activeConversationId
                      ? activeConversation
                        ? activeOther?.name ?? "Aguardando atendimento"
                        : "Carregando…"
                      : inboxLabels[inboxFilter]}
                  </h2>
                  {!activeConversationId && conversations && conversations.length > 0 && (
                    <span className={styles.subtitle}>
                      {scoped.length} {scoped.length === 1 ? "conversa" : "conversas"}
                    </span>
                  )}
                  {activeConversationId && activeConversation && !activeOther && (
                    <span className={styles.subtitle}>Um corretor vai responder em breve</span>
                  )}
                  {activeConversation && conversations && <span className={styles.subtitle}>
                    {inboxLabels[conversations.find(c => c.id === activeConversationId)?.inboxScope ?? "other"]}
                  </span>}
                </div>
              </div>

              <button type="button" className={styles.closeButton} onClick={closeSidebar} title="Fechar chat (ESC)">
                <X size={20} />
              </button>
            </header>

            {/* Conteúdo Principal da Sidebar */}
            <div className={styles.content}>
              {!token ? (
                <div className={styles.emptyState}>
                  <div className={styles.emptyBadgeIcon}>
                    <MessageCircle size={32} />
                  </div>
                  <h3 className={styles.emptyTitle}>Conversas Zhivago</h3>
                  <p className={styles.emptyText}>Entre na sua conta para ver e responder suas mensagens.</p>
                  <Suspense fallback={null}><LoginLink onNavigate={closeSidebar} /></Suspense>
                </div>
              ) : activeConversationId ? (
                /* Visualização da Conversa Ativa — só renderiza com o usuário carregado: sem ele
                   `currentUser.id` vinha vazio, o viewer não era reconhecido como participante e o
                   campo de mensagem nem aparecia. */
                !currentDetail || !user ? (
                  <DetailSkeleton />
                ) : !currentDetail.conversation ? (
                  <div className={styles.errorContainer}>
                    <p>{currentDetail.error ?? "Conversa não encontrada."}</p>
                    <button type="button" onClick={() => selectConversation(null)} className={styles.retryButton}>
                      Voltar para lista
                    </button>
                  </div>
                ) : (
                  <div className={styles.conversationWrapper}>
                    <ChatConversation
                      key={currentDetail.id}
                      conversation={currentDetail.conversation}
                      initialMessages={currentDetail.messages}
                      initialHasMore={currentDetail.hasMore}
                      token={token}
                      currentUser={{ id: user.id, role: user.role ?? "USER", name: user.name ?? "Usuário" }}
                    />
                  </div>
                )
              ) : (
                /* Visualização da Lista de Conversas com Busca */
                <div className={styles.listContainer}>
                  <div className={styles.inboxFilters} role="group" aria-label="Caixa de mensagens">
                    {(["all", "personal", "organization"] as const).filter(filter =>
                      filter !== "organization" || defaultInbox === "organization" || user?.accountType === "AGENCY" || conversations?.some(c => c.inboxScope === filter)
                    ).map((filter: InboxFilter) => {
                      const unread = unreadMessages(conversations ?? [], filter);
                      return <button type="button" key={filter} aria-pressed={filter === inboxFilter}
                        aria-label={`${inboxLabels[filter]}, ${unread} não lidas`}
                        onClick={() => { selectConversation(null); setInboxFilter(filter); setSearchQuery(""); }}>
                        {filter === "all" ? "Todas" : inboxLabels[filter]}{unread > 0 ? ` (${unread})` : ""}
                      </button>;
                    })}
                  </div>
                  <label htmlFor="chat-inbox-search" className={styles.searchLabel}>Buscar por pessoa ou imóvel</label>
                  <div className={styles.searchWrapper}>
                    <Search size={16} className={styles.searchIcon} />
                    <input
                      id="chat-inbox-search"
                      type="text"
                      placeholder="Buscar por pessoa ou imóvel…"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className={styles.searchInput}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className={styles.clearSearch}
                        onClick={() => setSearchQuery("")}
                        title="Limpar busca"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {inboxError ? (
                    <p role="alert">Não foi possível carregar as conversas. <button type="button" onClick={refreshUnreadCount}>Tentar novamente</button></p>
                  ) : conversations === null ? (
                    <ListSkeleton />
                  ) : filteredConversations.length === 0 ? (
                    <div className={styles.emptyState}>
                      <div className={styles.emptyBadgeIcon}>
                        <MessageCircle size={32} />
                      </div>
                      {searchQuery ? (
                        <p className={styles.emptyText}>
                          Nenhuma conversa encontrada para &quot;{searchQuery}&quot;.
                        </p>
                      ) : (
                        <>
                          <h3 className={styles.emptyTitle}>Sua caixa de entrada está vazia</h3>
                          <span className={styles.emptySubtext}>
                            {inboxFilter === "organization" ? "Os atendimentos da imobiliária em que você participa aparecerão aqui." : "As conversas deste contexto aparecerão aqui."}
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className={styles.list}>
                      {filteredConversations.map((c) => {
                        const other = c.participants.find((p) => p.id === c.lead?.userId) ?? c.participants.find((p) => p.id !== user?.id);
                        const lastMessage = c.messages[0];
                        const unread = c._count?.messages ?? 0;

                        return (
                          <button
                            key={c.id}
                            type="button"
                            className={`${styles.item} ${unread > 0 ? styles.itemUnread : ""}`}
                            onClick={() => selectConversation(c.id)}
                          >
                            <div className={styles.avatarWrapper}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={avatarUrl(other?.name, other?.avatar)} alt="" className={styles.avatar} />
                              {c.property.image && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={c.property.image} alt="" className={styles.propertyThumb} />
                              )}
                            </div>

                            <div className={styles.itemBody}>
                              <div className={styles.itemRow}>
                                <span className={styles.itemName}>{other?.name ?? "Aguardando atendimento"}</span>
                                {lastMessage && (
                                  <span className={styles.itemTime}>{formatTime(lastMessage.createdAt)}</span>
                                )}
                              </div>

                              <div className={styles.itemRow}>
                                <span className={styles.itemPreview}>
                                  {c.isReported && <span className={styles.reportedBadge}>Denunciada</span>}
                                  <span className={styles.itemPreviewText}>
                                    {lastMessage ? messagePreview(lastMessage, user?.id) : "Nenhuma mensagem ainda"}
                                  </span>
                                </span>
                                {unread > 0 && <span className={styles.unreadBadge}>{unread > 99 ? "99+" : unread}</span>}
                              </div>

                              <div className={styles.propertyTag}>
                                <Building2 size={12} />
                                <span>{c.property.name} · {inboxLabels[c.inboxScope ?? "other"]}</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
