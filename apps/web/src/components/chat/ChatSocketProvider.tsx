"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ConversationListItem } from "@/lib/chat-api";
import { unreadMessages } from "@/lib/chat-inbox";
import { activeProfile, profileOfPath, readTabProfile, subscribeTabProfile, writeTabProfile, type Profile } from "@/lib/profile";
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
  /** Recebida como integrante da imobiliária; sem isso, é assunto pessoal. */
  organizationId?: string | null;
}

/** Vínculo ativo com imobiliária, para o seletor de perfil. */
export interface ActiveMembership { role: string; organizationId: string; name: string; logo: string | null }

interface ChatSocketContextValue {
  socket: Socket | null;
  /** Se o socket está conectado agora — a tela de conversa mostra "Reconectando…" quando não. */
  isConnected: boolean;
  unreadCount: number;
  /** Perfil em uso nesta aba (lib/profile.ts): decide caixa de mensagens, avisos e menus. */
  profile: Profile;
  /** Troca o perfil desta aba, sem sair da conta. */
  switchProfile: (profile: Profile) => void;
  conversations: ConversationListItem[] | null;
  inboxError: boolean;
  /** A área da imobiliária (barra lateral com Conversas) está montada. */
  workspaceActive: boolean;
  setWorkspaceActive: (active: boolean) => void;
  refreshUnreadCount: () => void;
  isSidebarOpen: boolean;
  activeConversationId: string | null;
  token: string | null;
  user: SessionUser | null;
  /** Vínculo ativo; `null` sem vínculo e `undefined` enquanto não se sabe. */
  membership: ActiveMembership | null | undefined;
  /** Endereço da central de Conversas, já apontando para a conversa quando houver. */
  messagesHref: (conversationId?: string) => string;
  openSidebar: (conversationId?: string) => void;
  closeSidebar: () => void;
  selectConversation: (id: string | null) => void;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  refreshNotifications: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const NO_NOTIFICATIONS: AppNotification[] = [];

const ChatSocketContext = createContext<ChatSocketContextValue>({
  socket: null,
  isConnected: false,
  unreadCount: 0,
  profile: "personal",
  switchProfile: () => {},
  conversations: null,
  inboxError: false,
  workspaceActive: false,
  setWorkspaceActive: () => {},
  refreshUnreadCount: () => {},
  isSidebarOpen: false,
  activeConversationId: null,
  token: null,
  user: null,
  membership: undefined,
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
  const [membershipState, setMembership] = useState<{ token: string; value: ActiveMembership | null } | null>(null);
  const membership = !token ? null : membershipState?.token === token ? membershipState.value : undefined;
  const tabProfile = useSyncExternalStore<Profile>(subscribeTabProfile, readTabProfile, () => "personal");
  const profile = activeProfile(pathname, workspaceActive, tabProfile, !!membership);
  // Entrar numa área fixa o perfil da aba, para as páginas neutras seguirem de onde a pessoa veio.
  const routeProfile = profileOfPath(pathname, workspaceActive);
  const routeRef = useRef(routeProfile);
  useEffect(() => { routeRef.current = routeProfile; }, [routeProfile]);
  useEffect(() => { if (!token) writeTabProfile("personal"); else if (routeProfile) writeTabProfile(routeProfile); }, [routeProfile, token]);
  // Tudo que é carregado leva o perfil junto: trocar de perfil nunca mostra a lista do outro.
  const scope = `${token}:${profile}`;
  const scopeRef = useRef(scope);
  const [inbox, setInbox] = useState<{ scope: string; items: ConversationListItem[] } | null>(null);
  const [inboxError, setInboxError] = useState(false);
  const latestInboxRequest = useRef<symbol | null>(null);
  const conversations = inbox && inbox.scope === scope ? inbox.items : null;
  const unreadCount = unreadMessages(conversations ?? []);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [notificationBox, setNotificationBox] = useState<{ scope: string; items: AppNotification[] } | null>(null);
  const notifications = notificationBox && notificationBox.scope === scope ? notificationBox.items : NO_NOTIFICATIONS;
  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length;
  const updateNotifications = useCallback((change: (items: AppNotification[]) => AppNotification[]) =>
    setNotificationBox((box) => box && { ...box, items: change(box.items) }), []);
  const router = useRouter();

  /** Perdeu o vínculo (saiu, foi removido): sai da área da imobiliária na hora, com explicação. */
  const onMembershipLost = useCallback(() => {
    if (token) setMembership({ token, value: null });
    writeTabProfile("personal");
    setIsSidebarOpen(false);
    if (routeRef.current === "organization") router.replace("/dashboard?aviso=sem-vinculo");
  }, [router, token]);

  const switchProfile = useCallback((next: Profile) => {
    writeTabProfile(next);
    setIsSidebarOpen(false);
    setActiveConversationId(null);
  }, []);

  const messagesHref = useCallback((conversationId?: string) =>
    `/empresa/mensagens${conversationId ? `?c=${encodeURIComponent(conversationId)}` : ""}`, []);

  const openSidebar = useCallback((conversationId?: string) => {
    if (profile === "organization") {
      // Perfil da imobiliária: o chat é a central de Conversas. Nos editores de anúncio abre em outra aba
      // para não perder o que está sendo preenchido.
      const href = messagesHref(conversationId);
      if (/^\/anuncios\/(novo|[^/]+\/editar)/.test(window.location.pathname)) window.open(href, "_blank", "noopener");
      else router.push(href);
      return;
    }
    setActiveConversationId(conversationId ?? null);
    setIsSidebarOpen(true);
  }, [profile, messagesHref, router]);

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
    authFetch(`${getPublicApiUrl()}/conversations?context=${profile}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (res.status === 403 && (await res.json().catch(() => null))?.code === "NO_ACTIVE_MEMBERSHIP") { onMembershipLost(); return []; }
        if (!res.ok) throw new Error("Falha ao carregar mensagens");
        return res.json();
      })
      .then((items: ConversationListItem[]) => {
        if (current !== latestInboxRequest.current) return;
        setInbox({ scope, items });
        setInboxError(false);
      })
      .catch(() => { if (current === latestInboxRequest.current) setInboxError(true); });
  }, [token, profile, scope, onMembershipLost]);

  const refreshNotifications = useCallback(() => {
    if (!token) return;
    authFetch(`${getPublicApiUrl()}/notifications?context=${profile}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: AppNotification[]) => {
        // Resposta de um perfil que a pessoa já trocou não entra na tela.
        if (scopeRef.current === scope) setNotificationBox({ scope, items: data });
      })
      .catch(() => {});
  }, [token, profile, scope]);

  const markNotificationRead = useCallback(
    (id: string) => {
      if (!token) return;
      updateNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      authFetch(`${getPublicApiUrl()}/notifications/${id}/read`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    },
    [token, updateNotifications]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!token) return;
    updateNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    authFetch(`${getPublicApiUrl()}/notifications/read-all?context=${profile}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }, [token, profile, updateNotifications]);

  // Vínculo ativo: só ele torna o perfil profissional disponível no seletor.
  const refreshMembership = useCallback(async () => {
    if (!token) return;
    try {
      const res = await authFetch(`${getPublicApiUrl()}/organizations/me`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.status === 404) { onMembershipLost(); return; }
      const data = res.ok ? await res.json() : null;
      if (data?.organization) setMembership({ token, value: { role: data.role, organizationId: data.organization.id, name: data.organization.name, logo: data.organization.logo ?? null } });
      else setMembership((current) => current?.token === token ? current : { token, value: null });
    } catch {
      setMembership((current) => current?.token === token ? current : { token, value: null });
    }
  }, [token, onMembershipLost]);

  // Primeira carga e troca de perfil: busca a caixa e os avisos do perfil em uso.
  useEffect(() => {
    scopeRef.current = scope;
    if (!token) return;
    queueMicrotask(() => { refreshUnreadCount(); refreshNotifications(); });
  }, [scope, token, refreshUnreadCount, refreshNotifications]);

  // O socket é um só para a conta inteira; os ouvintes usam sempre a versão atual destas funções.
  const live = useRef({ refreshUnreadCount, refreshNotifications, refreshMembership });
  useEffect(() => { live.current = { refreshUnreadCount, refreshNotifications, refreshMembership }; }, [refreshUnreadCount, refreshNotifications, refreshMembership]);

  useEffect(() => {
    if (!token) return;
    queueMicrotask(() => { void live.current.refreshMembership(); });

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
    const refreshInbox = () => live.current.refreshUnreadCount();
    newSocket.on("receiveMessage", refreshInbox);
    newSocket.on("messagesRead", refreshInbox);
    newSocket.on("conversationUpdated", refreshInbox);
    newSocket.on("membershipChanged", () => { void live.current.refreshMembership(); });
    // Só admins recebem: nova denúncia → a Central de Conversas do /admin atualiza a lista.
    newSocket.on("conversationReported", refreshInbox);
    // Reconexão (o Cloud Run derruba conexões longas): o que chegou enquanto estava desconectado
    // não é reenviado pelo servidor — o contador se recalcula aqui e cada tela de conversa aberta
    // ressincroniza as próprias mensagens no mesmo evento.
    newSocket.on("connect", () => {
      setIsConnected(true);
      refreshInbox();
    });
    newSocket.on("disconnect", () => setIsConnected(false));
    newSocket.on("receiveNotification", (notification: AppNotification) => {
      // Só entra na lista do perfil a que pertence; a do outro perfil recarrega quando for aberta.
      const target = `${token}:${notification.organizationId ? "organization" : "personal"}`;
      setNotificationBox((box) => box?.scope === target && !box.items.some((n) => n.id === notification.id) ? { ...box, items: [notification, ...box.items] } : box);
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
      setNotificationBox(null);
    };
  }, [token]);

  return (
    <ChatSocketContext.Provider
      value={{
        socket,
        isConnected,
        unreadCount,
        profile,
        switchProfile,
        membership,
        conversations,
        inboxError,
        workspaceActive,
        setWorkspaceActive,
        refreshUnreadCount,
        isSidebarOpen,
        activeConversationId,
        token,
        user,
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
