"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ConversationListItem } from "@/lib/chat-api";
import { unreadMessages, type InboxFilter } from "@/lib/chat-inbox";
import { io, type Socket } from "socket.io-client";
import { getPublicApiUrl } from "@/lib/public-api";
import type { SessionUser } from "@/lib/session";
import { authFetch, freshToken } from "@/lib/browser-token";

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

interface ChatSocketContextValue {
  socket: Socket | null;
  /** Se o socket está conectado agora — a tela de conversa mostra "Reconectando…" quando não. */
  isConnected: boolean;
  unreadCount: number;
  inboxFilter: InboxFilter;
  defaultInbox: InboxFilter;
  conversations: ConversationListItem[] | null;
  inboxError: boolean;
  /** A área da imobiliária (barra lateral com Conversas) está montada. */
  workspaceActive: boolean;
  setWorkspaceActive: (active: boolean) => void;
  setInboxFilter: (filter: InboxFilter) => void;
  refreshUnreadCount: () => void;
  isSidebarOpen: boolean;
  activeConversationId: string | null;
  token: string | null;
  user: SessionUser | null;
  /**
   * Membro ativo de uma imobiliária: usa a central de Conversas (estilo WhatsApp) em
   * /empresa/mensagens no lugar da gaveta. `null` enquanto não se sabe.
   */
  isAgencyMember: boolean | null;
  /** Endereço da central de Conversas, já apontando para a conversa quando houver. */
  messagesHref: (conversationId?: string) => string;
  openSidebar: (conversationId?: string, filter?: InboxFilter) => void;
  closeSidebar: () => void;
  selectConversation: (id: string | null) => void;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  refreshNotifications: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const ChatSocketContext = createContext<ChatSocketContextValue>({
  socket: null,
  isConnected: false,
  unreadCount: 0,
  inboxFilter: "all",
  defaultInbox: "all",
  conversations: null,
  inboxError: false,
  workspaceActive: false,
  setWorkspaceActive: () => {},
  setInboxFilter: () => {},
  refreshUnreadCount: () => {},
  isSidebarOpen: false,
  activeConversationId: null,
  token: null,
  user: null,
  isAgencyMember: null,
  messagesHref: () => "/empresa/mensagens",
  openSidebar: () => {},
  closeSidebar: () => {},
  selectConversation: () => {},
  notifications: [],
  unreadNotificationCount: 0,
  refreshNotifications: () => {},
  markNotificationRead: () => {},
  markAllNotificationsRead: () => {},
});

/** Único ponto de acesso ao socket compartilhado — nenhum outro componente deve chamar `io(...)`
 *  diretamente. É exatamente essa duplicação que causava o bug de conexão dupla no mobile. */
export function useChatSocket(): ChatSocketContextValue {
  return useContext(ChatSocketContext);
}

export function ChatSocketProvider({
  token,
  children,
}: {
  token: string | null;
  children: React.ReactNode;
}) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [workspaceActive, setWorkspaceActive] = useState(false);
  const pathname = usePathname();
  const companyRoute = pathname === "/empresa" || pathname.startsWith("/empresa/") ||
    (workspaceActive && (pathname === "/equipe" || pathname === "/imobiliaria" || pathname.startsWith("/imobiliaria/leads/") ||
      pathname.startsWith("/anuncios") || pathname === "/configuracoes/imobiliaria"));
  const defaultInbox: InboxFilter = companyRoute ? "organization" : "all";
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>("all");
  const [inbox, setInbox] = useState<{ token: string; items: ConversationListItem[] } | null>(null);
  const [inboxError, setInboxError] = useState(false);
  const latestInboxRequest = useRef<symbol | null>(null);
  const conversations = inbox && inbox.token === token ? inbox.items : null;
  const unreadCount = unreadMessages(conversations ?? [], defaultInbox);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [membership, setMembership] = useState<{ token: string; member: boolean } | null>(null);
  // Dentro da área da imobiliária já se sabe que é membro, mesmo antes da consulta voltar.
  const isAgencyMember = workspaceActive ? true : membership && membership.token === token ? membership.member : null;
  const router = useRouter();

  const messagesHref = useCallback((conversationId?: string) =>
    `/empresa/mensagens${conversationId ? `?c=${encodeURIComponent(conversationId)}` : ""}`, []);

  const openSidebar = useCallback((conversationId?: string, filter: InboxFilter = defaultInbox) => {
    if (isAgencyMember) {
      // Imobiliária: o chat é a central de Conversas. Nos editores de anúncio abre em outra aba
      // para não perder o que está sendo preenchido.
      const href = messagesHref(conversationId);
      if (/^\/anuncios\/(novo|[^/]+\/editar)/.test(window.location.pathname)) window.open(href, "_blank", "noopener");
      else router.push(href);
      return;
    }
    setInboxFilter(filter);
    setActiveConversationId(conversationId ?? null);
    setIsSidebarOpen(true);
  }, [defaultInbox, isAgencyMember, messagesHref, router]);

  const closeSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  const selectConversation = useCallback((id: string | null) => {
    setActiveConversationId(id);
  }, []);

  const refreshUnreadCount = useCallback(() => {
    if (!token) return;
    const current = Symbol();
    latestInboxRequest.current = current;
    authFetch(`${getPublicApiUrl()}/conversations`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Falha ao carregar mensagens");
        return res.json();
      })
      .then((items: ConversationListItem[]) => {
        if (current !== latestInboxRequest.current) return;
        setInbox({ token, items });
        setInboxError(false);
      })
      .catch(() => { if (current === latestInboxRequest.current) setInboxError(true); });
  }, [token]);

  const refreshNotifications = useCallback(() => {
    if (!token) {
      setNotifications([]);
      setUnreadNotificationCount(0);
      return;
    }
    authFetch(`${getPublicApiUrl()}/notifications`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: AppNotification[]) => {
        setNotifications(data);
        setUnreadNotificationCount(data.filter((n) => !n.isRead).length);
      })
      .catch(() => {});
  }, [token]);

  const markNotificationRead = useCallback(
    (id: string) => {
      if (!token) return;
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadNotificationCount((prev) => Math.max(0, prev - 1));
      authFetch(`${getPublicApiUrl()}/notifications/${id}/read`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    },
    [token]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!token) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadNotificationCount(0);
    authFetch(`${getPublicApiUrl()}/notifications/read-all`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!token) return;

    queueMicrotask(() => {
      refreshUnreadCount();
      refreshNotifications();
    });

    // Vínculo com imobiliária: decide entre a central de Conversas e a gaveta de chat.
    authFetch(`${getPublicApiUrl()}/organizations/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => setMembership({ token, member: res.ok && !!(await res.json().catch(() => null))?.organization }))
      .catch(() => setMembership({ token, member: false }));

    // Carrega perfil do usuário
    authFetch(`${getPublicApiUrl()}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((userData) => setUser(userData))
      .catch(() => setUser(null));

    // A chave é pedida a cada (re)conexão: depois de 30 minutos a reconexão usa uma renovada.
    const seed = token;
    const newSocket = io(getPublicApiUrl(), { auth: (cb) => { void freshToken(seed).then((t) => cb({ token: t })); } });
    newSocket.on("receiveMessage", () => refreshUnreadCount());
    newSocket.on("messagesRead", refreshUnreadCount);
    newSocket.on("conversationUpdated", refreshUnreadCount);
    // Só admins recebem: nova denúncia → a Central de Conversas do /admin atualiza a lista.
    newSocket.on("conversationReported", refreshUnreadCount);
    // Reconexão (o Cloud Run derruba conexões longas): o que chegou enquanto estava desconectado
    // não é reenviado pelo servidor — o contador se recalcula aqui e cada tela de conversa aberta
    // ressincroniza as próprias mensagens no mesmo evento.
    newSocket.on("connect", () => {
      setIsConnected(true);
      refreshUnreadCount();
    });
    newSocket.on("disconnect", () => setIsConnected(false));
    newSocket.on("receiveNotification", (notification: AppNotification) => {
      setNotifications((prev) => [notification, ...prev]);
      setUnreadNotificationCount((prev) => prev + 1);
    });
    queueMicrotask(() => {
      setSocket(newSocket);
    });

    return () => {
      newSocket.disconnect();
      setSocket(null);
      setIsConnected(false);
      setUser(null);
      latestInboxRequest.current = null;
      setInbox(null);
      setInboxError(false);
      setActiveConversationId(null);
      setIsSidebarOpen(false);
      setNotifications([]);
      setUnreadNotificationCount(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <ChatSocketContext.Provider
      value={{
        socket,
        isConnected,
        unreadCount,
        defaultInbox,
        inboxFilter,
        setInboxFilter,
        conversations,
        inboxError,
        workspaceActive,
        setWorkspaceActive,
        refreshUnreadCount,
        isSidebarOpen,
        activeConversationId,
        token,
        user,
        isAgencyMember,
        messagesHref,
        openSidebar,
        closeSidebar,
        selectConversation,
        notifications,
        unreadNotificationCount,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </ChatSocketContext.Provider>
  );
}
