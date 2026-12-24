"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Ban, Flag, Lock, Unlock, Send, Handshake, CalendarRange, WifiOff, RotateCcw, ArrowDown } from "@/components/icons";
import type { Negotiation, NegotiationRound } from "@zhivago/shared";
import { useChatSocket } from "./ChatSocketProvider";
import {
  deltaText,
  formatBRL,
  NegotiationModal,
  NegotiationRoundCard,
  parseProposalArgument,
  PAYMENT_METHODS,
  type NegotiationModalMode,
} from "./NegotiationWidgets";
import {
  createClientId,
  formatDayLabel,
  mergeMessages,
  OPERATION_LABEL,
  parseMetadata,
  PRICE_SUFFIX,
  replaceServerMessages,
  type LocalChatMessage,
} from "./chat-utils";
import { getPublicApiUrl } from "@/lib/public-api";
import { fetchMessagePage } from "@/lib/chat-messages";
import { isCheckInOver, isStayOver } from "@/lib/booking-phase";
import type { ChatCommand, ChatMessage, ConversationDetail } from "@/lib/chat-api";
import baseStyles from "./ChatConversation.module.css";
import whatsappStyles from "./ChatConversationWhatsApp.module.css";
import { authFetch } from "@/lib/browser-token";

/**
 * Pele "whatsapp" (área da imobiliária): mesma lógica, outra aparência. As classes da pele são
 * somadas às da base, e as regras da pele vêm presas a `.wa` (no wrapper) para vencer a base.
 */
function skinStyles(skin: "default" | "whatsapp"): Record<string, string> {
  if (skin !== "whatsapp") return baseStyles;
  const merged: Record<string, string> = { ...baseStyles };
  for (const [key, value] of Object.entries(whatsappStyles)) merged[key] = merged[key] ? `${merged[key]} ${value}` : value;
  merged.wrapper = `${merged.wrapper} ${whatsappStyles.wa}`;
  return merged;
}

/** Recibo de leitura: texto na pele padrão, dois tiques (azuis quando lida) na pele WhatsApp. */
function Receipt({ isRead, skin, className }: { isRead: boolean; skin: "default" | "whatsapp"; className: string }) {
  if (skin !== "whatsapp") return <span className={className}>{isRead ? "Visualizada" : "Enviada"}</span>;
  return (
    <span className={className} data-read={isRead || undefined} aria-label={isRead ? "Visualizada" : "Enviada"} title={isRead ? "Visualizada" : "Enviada"}>
      <svg viewBox="0 0 16 11" width="16" height="11" aria-hidden="true"><path d="M11.07.65 4.9 6.82 2.4 4.32 1.33 5.39 4.9 8.96l7.24-7.24L11.07.65Z" fill="currentColor"/><path d="M14.67.65 8.5 6.82l-.73-.73-1.07 1.07 1.8 1.8 7.24-7.24L14.67.65Z" fill="currentColor"/></svg>
    </span>
  );
}

interface ChatConversationProps {
  conversation: ConversationDetail;
  initialMessages: ChatMessage[];
  /** Há mensagens mais antigas que as iniciais no servidor (histórico vem em páginas de 50). */
  initialHasMore?: boolean;
  token: string;
  currentUser: { id: string; role: string; name: string };
  /** "whatsapp" = visual da central de conversas da imobiliária; o padrão é o chat de sempre. */
  skin?: "default" | "whatsapp";
  /** Com quem a equipe está falando (o cliente da oportunidade) quando há mais de um participante. */
  counterpartId?: string | null;
}

const CARD_TYPES = new Set([
  "NEGOTIATION_ROUND",
  "OFFER_REQUEST",
  "OFFER_APPROVED",
  "OFFER_REJECTED",
  "BOOKING_REQUEST",
  "BOOKING_APPROVED",
  "BOOKING_REJECTED",
  "BOOKING_CANCELLED",
]);

// Mensagens do mesmo remetente com menos que isso de intervalo viram um "bloco" (sem repetir hora).
const GROUP_WINDOW_MS = 5 * 60 * 1000;
const SEND_TIMEOUT_MS = 15_000;

// "/proposta 450000 financiamento" e aliases (ver CHAT_COMMANDS em socket.ts); "/negociar" só com valor.
const PROPOSAL_COMMAND_RE =
  /^(\/(?:proposta|propor|oferta|ofertar|contraproposta|contrapropor|contra|venda|vender|ofertar-venda|comprar|compra|quero-comprar)(?=\s|$)|\/(?:negociar|negocia[çc][ãa]o|negociando)(?=\s+\S))\s*(.*)$/i;
const SALE_OFFER_RE = /^\/(venda|vender|ofertar-venda)$/i;
const BUY_RE = /^\/(comprar|compra|quero-comprar)$/i;

function upsertNegotiation(list: Negotiation[], next: Negotiation): Negotiation[] {
  return list.some((n) => n.id === next.id) ? list.map((n) => (n.id === next.id ? next : n)) : [...list, next];
}

function formatPrice(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

const REPORT_REASONS = [
  { value: "HARASSMENT", label: "Assédio ou ameaça" },
  { value: "FRAUD", label: "Golpe ou fraude" },
  { value: "OFFENSIVE", label: "Conteúdo ofensivo" },
  { value: "SPAM", label: "Spam ou propaganda" },
  { value: "OTHER", label: "Outro motivo" },
] as const;

/** Envia a denúncia — devolve a mensagem de erro, ou null se deu certo. */
async function reportConversationRequest(token: string, id: string, reason: string, details: string): Promise<string | null> {
  try {
    const res = await authFetch(`${getPublicApiUrl()}/conversations/${id}/report`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ reason, ...(details.trim() ? { details: details.trim() } : {}) }),
    });
    if (res.ok) return null;
    const data = await res.json().catch(() => null);
    return typeof data?.message === "string" ? data.message : "Não foi possível enviar a denúncia.";
  } catch {
    return "Não foi possível conectar ao servidor.";
  }
}

/** Encerrar/reabrir/bloquear/desbloquear — devolve a mensagem de erro, ou null se deu certo. */
async function conversationAction(
  token: string,
  method: "PATCH" | "POST" | "DELETE",
  path: string
): Promise<string | null> {
  try {
    const res = await authFetch(`${getPublicApiUrl()}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(method === "DELETE" ? {} : { "Content-Type": "application/json" }) },
      body: method === "DELETE" ? undefined : "{}",
    });
    if (res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.message ?? data?.error ?? "Não foi possível concluir a ação. Tente novamente.";
  } catch {
    return "Não foi possível conectar ao servidor.";
  }
}

// Mensagens automáticas de encerramento/reabertura: aparecem centralizadas, como aviso do sistema.
const SYSTEM_TYPES = new Set(["CONVERSATION_CLOSED", "CONVERSATION_REOPENED"]);

async function patchRequest(
  token: string,
  kind: "bookings" | "offers",
  id: string,
  action: "approve" | "reject"
): Promise<string | null> {
  try {
    const res = await authFetch(`${getPublicApiUrl()}/${kind}/${id}/${action}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
    });
    if (res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.error ?? "Não foi possível concluir a ação. Tente novamente.";
  } catch {
    return "Não foi possível conectar ao servidor.";
  }
}

export function ChatConversation({ conversation: initialConversation, initialMessages, initialHasMore = false, token, currentUser, skin = "default", counterpartId = null }: ChatConversationProps) {
  const styles = useMemo(() => skinStyles(skin), [skin]);
  const { socket, isConnected, refreshUnreadCount, closeSidebar } = useChatSocket();
  // A conversa (permissões, comandos disponíveis) é recarregada a cada ressincronização — o que o
  // viewer pode fazer muda conforme reservas/propostas são respondidas.
  const [conversation, setConversation] = useState(initialConversation);
  const [messages, setMessages] = useState<LocalChatMessage[]>(initialMessages);
  // Histórico em páginas: as 50 mais recentes chegam prontas; as anteriores, sob demanda.
  const [hasOlder, setHasOlder] = useState(initialHasMore);
  const [olderState, setOlderState] = useState<"idle" | "loading" | "error">("idle");
  const loadedOlderRef = useRef(false);
  // Altura/rolagem antes de inserir mensagens antigas no topo — para a tela não pular.
  const prependAnchorRef = useRef<{ height: number; top: number } | null>(null);
  const [input, setInput] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isClosed, setIsClosed] = useState(initialConversation.isClosed);
  const [isReported, setIsReported] = useState(initialConversation.isReported);
  // Modal "reabrir conversa?" do cliente — abre sozinho quando a imobiliária encerra; "Agora não"
  // fecha e deixa o botão de reabrir na faixa de baixo.
  const [reopenPromptDismissed, setReopenPromptDismissed] = useState(false);
  // Chave de idempotência da proposta em envio: repetir (duplo clique, rede instável) não duplica.
  const roundKeyRef = useRef<string | null>(null);
  const [reportForm, setReportForm] = useState<{ reason: string; details: string; error: string | null; sending: boolean } | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [negotiations, setNegotiations] = useState<Negotiation[]>([]);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  // null = fechado; { counterTo: null } = proposta nova; com counterTo = contraproposta. `mode`
  // "sale"/"buy" = oferta de venda do anunciante / compra pelo valor anunciado.
  const [negotiationModal, setNegotiationModal] = useState<{
    counterTo: { negotiation: Negotiation; round: NegotiationRound } | null;
    mode?: NegotiationModalMode;
  } | null>(null);
  const [commandMenuIndex, setCommandMenuIndex] = useState(0);
  const [commandMenuDismissed, setCommandMenuDismissed] = useState(false);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const nearBottomRef = useRef(true);
  const firstScrollRef = useRef(true);
  const resyncSeqRef = useRef(0);
  const readRequestRef = useRef(false);
  const readMessageIdsRef = useRef(new Set<string>());

  const conversationId = conversation.id;
  const isParticipant = conversation.participants.some((p) => p.id === currentUser.id);
  const isAdmin = currentUser.role === "ADMIN";
  const isAuditor = !isParticipant && isAdmin;
  // Dono, administrador ou gerente da imobiliária acompanhando o atendimento (só leitura): quem
  // responde é o corretor responsável. Mensagens da equipe ficam à direita; do cliente, à esquerda.
  const isTeamViewer = !isParticipant && !isAdmin && conversation.viewerMode === "team";
  const customerId = conversation.customerId ?? counterpartId ?? null;
  const other = (counterpartId ? conversation.participants.find((p) => p.id === counterpartId) : undefined)
    ?? conversation.participants.find((p) => p.id !== currentUser.id);

  // Negociação de valor (lib/negotiations.ts no backend): o lado do viewer é o do anúncio quando
  // ele pode gerenciar a conversa; senão é o cliente.
  const viewerSide = conversation.canManage ? "LISTING" : "CUSTOMER";
  const isBlocked = !!conversation.block?.active;
  // Admin da plataforma não aluga nem compra: do lado do cliente, não negocia (o backend também barra).
  const adminAsCustomer = isAdmin && !conversation.canManage;
  const canActOnNegotiation = isParticipant && !isAuditor && !adminAsCustomer && !isClosed && !isBlocked;
  // Cliente (lado que não gerencia o anúncio) com conversa encerrada pela imobiliária.
  const showReopenPrompt =
    isClosed && !!conversation.canReopen && isParticipant && !conversation.canManage && !reopenPromptDismissed;
  const canNegotiate =
    canActOnNegotiation && conversation.property.acceptsNegotiation && conversation.property.status === "APPROVED";
  const isSale = conversation.property.operationType === "SALE";
  // Venda dá pra fechar mesmo sem negociação: o anunciante oferece (/venda) e o comprador compra
  // pelo valor anunciado (/comprar). Contraproposta só se o anúncio aceitar negociar (ou pro
  // anunciante, que define o preço).
  const canCloseSale = canActOnNegotiation && isSale && conversation.property.status === "APPROVED";
  const canCounter = conversation.property.acceptsNegotiation || conversation.canManage;
  const openNegotiation = negotiations.find((n) => n.status === "OPEN");
  // Com valor acordado ou fechamento registrado nesta conversa, não se abre outra negociação
  // (o servidor recusa): o próximo passo é registrar o fechamento ou desfazer o acordo no card.
  const hasAgreement = negotiations.some((n) => n.status === "AGREED" || n.status === "DEAL_CLOSED");
  const pendingRound = openNegotiation?.rounds.find((r) => r.status === "PENDING");
  // Temporada: negocia-se o total de uma reserva já solicitada. Sem ela, o chat orienta o próximo
  // passo em vez de abrir uma proposta que o servidor recusaria.
  const needsBooking = !!conversation.negotiationNeedsBooking && !openNegotiation;
  const waitingOnOther = !!pendingRound && pendingRound.side === viewerSide;

  // Menu de "/" (autocomplete de comandos, ver docs do backend em socket.ts CHAT_COMMANDS): digitar
  // "/" abre a lista dos comandos que fazem sentido AGORA nesta conversa (já vem filtrada pelo
  // backend em `conversation.availableCommands` — vazio se o viewer não pode agir); continuar
  // digitando filtra pelo texto após a "/".
  const slashQuery = input.startsWith("/") ? input.toLowerCase() : null;
  const matchingCommands =
    slashQuery !== null
      ? conversation.availableCommands.filter(
          (cmd) => cmd.trigger.startsWith(slashQuery) || cmd.aliases.some((alias) => alias.startsWith(slashQuery))
        )
      : [];
  const showCommandMenu = !commandMenuDismissed && !isClosed && isParticipant && matchingCommands.length > 0;

  // Prévia de "/proposta <valor> [forma de pagamento]" enquanto se digita: mostra o valor lido, a
  // diferença pro anúncio e, na venda, atalhos de forma de pagamento.
  const proposalMatch = canNegotiate || canCloseSale ? input.match(PROPOSAL_COMMAND_RE) : null;
  const proposalDraft = proposalMatch
    ? {
        command: proposalMatch[1]!,
        kind: SALE_OFFER_RE.test(proposalMatch[1]!) ? "sale" : BUY_RE.test(proposalMatch[1]!) ? "buy" : "propose",
        parsed: parseProposalArgument(proposalMatch[2] ?? ""),
      }
    : null;
  // Forma de pagamento sendo digitada ("/proposta 450000 fin") — vira sugestão em cinza + Tab.
  const partialMethod = proposalDraft?.parsed.unknownMethod
    ? PAYMENT_METHODS.find((m) => m.toLowerCase().startsWith(proposalDraft.parsed.unknownMethod!))
    : undefined;

  /**
   * Autocomplete: o que falta pra completar o que está sendo digitado — o comando destacado no
   * menu ("/pro" → "posta") ou a forma de pagamento ("fin" → "anciamento"). Aparece em cinza
   * dentro do campo e Tab aceita.
   */
  const highlightedCommand = showCommandMenu ? matchingCommands[commandMenuIndex] : undefined;
  const highlightedName = highlightedCommand
    ? [highlightedCommand.trigger, ...highlightedCommand.aliases].find((name) => name.startsWith(slashQuery ?? ""))
    : undefined;
  const ghostSuffix =
    highlightedName && !input.includes(" ")
      ? highlightedName.slice(input.length)
      : isSale && partialMethod && proposalDraft?.parsed.unknownMethod
        ? partialMethod.slice(proposalDraft.parsed.unknownMethod.length)
        : "";

  const authHeaders = { Authorization: `Bearer ${token}` };

  const markAsRead = useCallback(() => {
    const root = scrollRef.current;
    if (!isParticipant || document.visibilityState !== "visible" || !root || readRequestRef.current) return;
    const bounds = root.getBoundingClientRect();
    const messageIds = Array.from(root.querySelectorAll<HTMLElement>("[data-unread-message-id]"))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.bottom > Math.max(bounds.top, 0) && rect.top < Math.min(bounds.bottom, window.innerHeight)
          && rect.right > Math.max(bounds.left, 0) && rect.left < Math.min(bounds.right, window.innerWidth);
      })
      .map((element) => element.dataset.unreadMessageId!)
      .slice(0, 100);
    if (messageIds.length === 0) return;
    readRequestRef.current = true;
    authFetch(`${getPublicApiUrl()}/conversations/${conversationId}/read`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messageIds }),
    }).then((response) => {
      if (!response.ok) return;
      setMessages((prev) => prev.map((message) => messageIds.includes(message.id) ? { ...message, isRead: true } : message));
      refreshUnreadCount();
    }).catch(() => {}).finally(() => { readRequestRef.current = false; });
  }, [token, conversationId, isParticipant, refreshUnreadCount]);

  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(() => markAsRead(), { root, threshold: 0.1 });
    root.querySelectorAll("[data-unread-message-id]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [messages, markAsRead]);

  const loadDetail = useCallback(async () => {
    const res = await authFetch(`${getPublicApiUrl()}/conversations/${conversationId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data: ConversationDetail = await res.json();
    setConversation(data);
    setIsClosed(data.isClosed);
    setIsReported(data.isReported);
  }, [conversationId, token]);

  const loadNegotiations = useCallback(async () => {
    const res = await authFetch(`${getPublicApiUrl()}/conversations/${conversationId}/negotiations`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data: Negotiation[] = await res.json();
    setNegotiations(data);
  }, [conversationId, token]);

  /**
   * Busca de novo tudo o que a tela mostra. Chamada ao reconectar o socket e ao voltar pra aba: o
   * servidor não reenvia o que foi emitido enquanto a conexão estava caída, então sem isso as
   * mensagens desse intervalo simplesmente "sumiam" até recarregar a página.
   */
  const resync = useCallback(async () => {
    const seq = ++resyncSeqRef.current;
    try {
      const [page] = await Promise.all([
        fetchMessagePage(getPublicApiUrl(), token, conversationId),
        loadDetail(),
        loadNegotiations(),
      ]);
      if (!page || seq !== resyncSeqRef.current) return;
      const server: ChatMessage[] = page.messages.map((message) => ({
        ...message, isRead: message.isRead || readMessageIdsRef.current.has(message.id),
      }));
      // Só a página mais recente volta do servidor: o que já foi carregado de antes fica.
      setMessages((prev) => replaceServerMessages(prev, server, { partial: true }));
      if (!loadedOlderRef.current) setHasOlder(page.hasMore);
      markAsRead();
    } catch {
      // Sem rede — a próxima reconexão tenta de novo.
    }
  }, [conversationId, token, loadDetail, loadNegotiations, markAsRead]);

  useEffect(() => {
    markAsRead();
  }, [markAsRead]);

  useEffect(() => {
    let cancelled = false;
    authFetch(`${getPublicApiUrl()}/conversations/${conversationId}/negotiations`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Negotiation[] | null) => {
        if (!cancelled && data) setNegotiations(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [conversationId, token]);

  // Voltar pra aba depois de um tempo fora: o navegador pode ter suspendido a conexão.
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") resync();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [resync]);

  useEffect(() => {
    if (!socket) return;

    const handleReceive = (message: ChatMessage) => {
      if (message.conversationId !== conversationId) return;
      setMessages((prev) => mergeMessages(prev, [{ ...message, isRead: message.isRead || readMessageIdsRef.current.has(message.id) }]));
      if (message.senderId !== currentUser.id) markAsRead();
      // Card de reserva/proposta novo muda o que o viewer pode fazer (comandos de "/").
      if (CARD_TYPES.has(message.type)) loadDetail().catch(() => {});
      // Encerrada agora: o modal de reabrir volta a aparecer pro cliente.
      if (message.type === "CONVERSATION_CLOSED") setReopenPromptDismissed(false);
    };

    // Encerrada/reaberta/bloqueada (backend emite junto da mensagem automática, ou sozinho no bloqueio).
    const handleConversationUpdated = (update: { conversationId: string }) => {
      if (update.conversationId !== conversationId) return;
      loadDetail().catch(() => {});
    };

    // Estado de uma negociação mudou (nova rodada, aceite, recusa, expiração) — atualiza os cards
    // nas duas telas sem recarregar.
    const handleNegotiation = (negotiation: Negotiation) => {
      if (negotiation.conversationId !== conversationId) return;
      setNegotiations((prev) => upsertNegotiation(prev, negotiation));
      loadDetail().catch(() => {});
    };

    // Card de reserva respondido pelo outro lado.
    const handleMessageUpdated = (update: Pick<ChatMessage, "id" | "type" | "conversationId">) => {
      if (update.conversationId !== conversationId) return;
      setMessages((prev) => prev.map((m) => (m.id === update.id ? { ...m, type: update.type } : m)));
      loadDetail().catch(() => {});
    };

    const handleRead = (receipt: { conversationId: string; readerId: string; messageIds: string[] }) => {
      if (receipt.conversationId !== conversationId) return;
      receipt.messageIds.forEach((id) => readMessageIdsRef.current.add(id));
      setMessages((prev) => prev.map((message) => receipt.messageIds.includes(message.id) ? { ...message, isRead: true } : message));
    };
    socket.on("messagesRead", handleRead);
    socket.on("receiveMessage", handleReceive);
    socket.on("negotiationUpdated", handleNegotiation);
    socket.on("messageUpdated", handleMessageUpdated);
    socket.on("conversationUpdated", handleConversationUpdated);
    socket.on("connect", resync);
    return () => {
      socket.off("conversationUpdated", handleConversationUpdated);
      socket.off("receiveMessage", handleReceive);
      socket.off("messagesRead", handleRead);
      socket.off("negotiationUpdated", handleNegotiation);
      socket.off("messageUpdated", handleMessageUpdated);
      socket.off("connect", resync);
    };
  }, [socket, conversationId, currentUser.id, markAsRead, loadDetail, resync]);

  // Rolagem: só desce sozinho se o usuário já estava no fim (ou se a última mensagem é dele) —
  // antes qualquer mensagem nova arrancava quem estava lendo o histórico lá de cima.
  const lastMessageId = messages.at(-1)?.id;
  const lastMessageSender = messages.at(-1)?.senderId;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const anchor = prependAnchorRef.current;
    if (anchor) {
      // Mensagens antigas entraram no topo: mantém na tela o que a pessoa estava lendo.
      prependAnchorRef.current = null;
      el.scrollTop = el.scrollHeight - anchor.height + anchor.top;
      return;
    }
    if (firstScrollRef.current || nearBottomRef.current || lastMessageSender === currentUser.id) {
      el.scrollTo({ top: el.scrollHeight, behavior: firstScrollRef.current ? "auto" : "smooth" });
      firstScrollRef.current = false;
      setShowJumpToLatest(false);
    } else {
      setShowJumpToLatest(true);
    }
  }, [messages.length, lastMessageId, lastMessageSender, currentUser.id]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottomRef.current) setShowJumpToLatest(false);
    markAsRead();
  };

  const loadOlder = async () => {
    const oldest = messages.find((m) => !m.localStatus);
    if (!oldest || olderState === "loading") return;
    setOlderState("loading");
    const page = await fetchMessagePage(getPublicApiUrl(), token, conversationId, oldest.id).catch(() => null);
    if (!page) { setOlderState("error"); return; }
    const el = scrollRef.current;
    if (el && page.messages.length) prependAnchorRef.current = { height: el.scrollHeight, top: el.scrollTop };
    loadedOlderRef.current = true;
    setHasOlder(page.hasMore);
    setOlderState("idle");
    setMessages((prev) => mergeMessages(prev, page.messages));
  };

  const jumpToLatest = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    setShowJumpToLatest(false);
  };

  // Campo de texto cresce com o conteúdo até um limite (o CSS define o máximo).
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  const sendContent = (content: string) => {
    if (!content || !socket || isClosed || isBlocked || !isParticipant) return;
    setSendError(null);
    setInput("");
    setCommandMenuDismissed(false);

    const isCommand = content.startsWith("/");
    const clientId = createClientId();

    // Mensagem otimista: aparece na hora como "enviando" e é trocada pela do servidor na
    // confirmação. Comandos não viram mensagem, então não entram na lista.
    if (!isCommand) {
      const optimistic: LocalChatMessage = {
        id: clientId,
        clientId,
        localStatus: "sending",
        content,
        type: "TEXT",
        metadata: null,
        senderId: currentUser.id,
        conversationId,
        isRead: false,
        createdAt: new Date().toISOString(),
        sender: { id: currentUser.id, name: currentUser.name, avatar: null },
      };
      setMessages((prev) => [...prev, optimistic]);
    }

    const markFailed = (error: string) => {
      if (isCommand) setSendError(error);
      else setMessages((prev) => prev.map((m) => (m.clientId === clientId ? { ...m, localStatus: "failed" } : m)));
    };

    // Desconectado: o socket.io guardaria o envio e mandaria depois de reconectar — mas a tela já
    // teria marcado como falha e o "tentar de novo" duplicaria a mensagem. Falha na hora.
    if (!socket.connected) {
      markFailed("Sem conexão com o servidor. Tente novamente em instantes.");
      return;
    }

    socket
      .timeout(SEND_TIMEOUT_MS)
      .emit(
        "sendMessage",
        { conversationId, content },
        (err: Error | null, response?: { error?: string; success?: boolean; message?: ChatMessage }) => {
          if (err || !response) {
            markFailed("O servidor não respondeu. Tente novamente.");
            return;
          }
          if (response.error) {
            setMessages((prev) => prev.filter((m) => m.clientId !== clientId));
            setSendError(response.error);
            return;
          }
          if (response.message) {
            const confirmed = { ...response.message, isRead: response.message.isRead || readMessageIdsRef.current.has(response.message.id) };
            setMessages((prev) => mergeMessages(prev.filter((m) => m.clientId !== clientId), [confirmed]));
          } else {
            // Comando executado — o resultado chega pelos eventos de cada fluxo; atualiza os comandos.
            loadDetail().catch(() => {});
          }
        }
      );
  };

  const retryMessage = (message: LocalChatMessage) => {
    setMessages((prev) => prev.filter((m) => m.clientId !== message.clientId));
    sendContent(message.content);
  };

  const handleSend = (event: React.FormEvent) => {
    event.preventDefault();
    sendContent(input.trim());
  };

  const handleSelectCommand = (command: ChatCommand) => {
    // Comando que precisa de valor ("/proposta 450000"): deixa o cursor pronto pra digitá-lo em vez
    // de enviar sem nada — a prévia abaixo do campo guia o resto.
    if (command.argument) {
      setInput(`${command.trigger} `);
      setCommandMenuDismissed(true);
      inputRef.current?.focus();
      return;
    }
    sendContent(command.trigger);
  };

  const fillPaymentMethod = (method: string) => {
    if (!proposalDraft) return;
    setInput(`${proposalDraft.command} ${proposalDraft.parsed.valueText || ""}${proposalDraft.parsed.valueText ? " " : ""}${method}`);
    inputRef.current?.focus();
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = event.target.value;
    setInput(value);
    setCommandMenuIndex(0);
    if (!value.startsWith("/")) setCommandMenuDismissed(false);
  };

  /** Tab: aceita a sugestão em cinza (comando ou forma de pagamento). */
  const acceptGhost = (): boolean => {
    if (!ghostSuffix) return false;
    if (highlightedCommand && highlightedName && !input.includes(" ")) {
      setInput(highlightedCommand.argument ? `${highlightedName} ` : highlightedName);
      if (highlightedCommand.argument) setCommandMenuDismissed(true);
    } else {
      setInput(`${input}${ghostSuffix}`);
    }
    return true;
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Tab" && !event.shiftKey && acceptGhost()) {
      event.preventDefault();
      return;
    }
    if (showCommandMenu) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setCommandMenuIndex((i) => (i + 1) % matchingCommands.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setCommandMenuIndex((i) => (i - 1 + matchingCommands.length) % matchingCommands.length);
        return;
      }
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        handleSelectCommand(matchingCommands[commandMenuIndex]!);
        return;
      }
      if (event.key === "Escape") {
        setCommandMenuDismissed(true);
        return;
      }
    }
    // Enter envia; Shift+Enter quebra linha.
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendContent(input.trim());
    }
  };

  const submitReport = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reportForm || reportForm.sending) return;
    setReportForm({ ...reportForm, sending: true, error: null });
    const error = await reportConversationRequest(token, conversationId, reportForm.reason, reportForm.details);
    if (error) {
      setReportForm({ ...reportForm, sending: false, error });
      return;
    }
    setReportForm(null);
    setIsReported(true);
    setConversation((prev) => ({ ...prev, canReport: false, reportedByMe: true }));
  };

  /** Roda uma ação de conversa e recarrega o estado (permissões, bloqueio) a partir do servidor. */
  const runConversationAction = async (method: "PATCH" | "POST" | "DELETE", path: string) => {
    setBusyAction(true);
    setActionError(null);
    const error = await conversationAction(token, method, path);
    if (error) setActionError(error);
    await loadDetail().catch(() => {});
    setBusyAction(false);
    return !error;
  };

  const handleClose = async () => {
    const message = isAdmin && !conversation.canManage
      ? "Encerrar esta conversa? Só a administração poderá reabri-la."
      : "Encerrar esta conversa? O cliente recebe um aviso automático e não poderá mais enviar mensagens, mas pode pedir para reabrir.";
    if (!confirm(message)) return;
    await runConversationAction("PATCH", `/conversations/${conversationId}/close`);
  };

  const handleReopen = async () => {
    if (await runConversationAction("PATCH", `/conversations/${conversationId}/reopen`)) {
      setReopenPromptDismissed(false);
    }
  };

  const handleBlock = async () => {
    const message = conversation.canManage
      ? "Bloquear este cliente? Ele não poderá mais enviar mensagens, iniciar conversas ou fazer reservas com você" +
        (conversation.property.ownerId ? "." : " nem com ninguém da sua imobiliária.") +
        " Você pode desbloquear depois em Configurações."
      : "Bloquear este anunciante? Nenhum dos dois poderá mais enviar mensagens nesta ou em novas conversas. Você pode desbloquear depois em Configurações.";
    if (!confirm(message)) return;
    await runConversationAction("POST", `/conversations/${conversationId}/block`);
  };

  const handleUnblock = async () => {
    const id = conversation.block?.removableId;
    if (!id || !confirm("Desbloquear? Vocês voltam a poder trocar mensagens.")) return;
    await runConversationAction("DELETE", `/blocks/${id}`);
  };

  /** Envia proposta ou contraproposta; devolve a mensagem de erro, ou null se deu certo. */
  const handleSubmitRound = async (value: number, paymentMethod: string | null): Promise<string | null> => {
    roundKeyRef.current ??= createClientId();
    try {
      const res = await authFetch(`${getPublicApiUrl()}/conversations/${conversationId}/negotiations/rounds`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ value, paymentMethod, clientRequestId: roundKeyRef.current }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        // Recusa definitiva (4xx): a próxima tentativa é outro envio. Falha de rede mantém a chave.
        roundKeyRef.current = null;
        return data?.error ?? "Não foi possível enviar a proposta.";
      }
      roundKeyRef.current = null;
      // A mensagem do card e o estado também chegam pelo socket — aplicados aqui caso ele esteja
      // desconectado (o merge por id evita duplicar).
      if (data?.negotiation) setNegotiations((prev) => upsertNegotiation(prev, data.negotiation));
      if (data?.message) setMessages((prev) => mergeMessages(prev, [data.message]));
      if (data?.replayed) resync();
      setNegotiationModal(null);
      return null;
    } catch {
      return "Não foi possível conectar ao servidor.";
    }
  };

  const handleRoundAction = async (roundId: string, action: "accept" | "reject" | "withdraw") => {
    if (action === "accept") {
      const round = negotiations.flatMap((n) => n.rounds).find((r) => r.id === roundId);
      const operation = negotiations.find((n) => n.rounds.some((r) => r.id === roundId))?.operationType;
      const message =
        operation === "DAILY_RENT"
          ? `Aceitar ${round ? formatBRL(round.value) : "esta proposta"}? A reserva é confirmada com esse valor.`
          : `Aceitar ${round ? formatBRL(round.value) : "esta proposta"} como valor acordado? O anúncio continua disponível até o fechamento ser registrado, e o acordo pode ser desfeito com motivo.`;
      if (!confirm(message)) return;
    }
    setActionError(null);
    try {
      const res = await authFetch(`${getPublicApiUrl()}/offers/${roundId}/${action}`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setActionError(data?.error ?? "Não foi possível concluir a ação. Tente novamente.");
        // Provavelmente o estado mudou do outro lado — traz a versão atual.
        resync();
        return;
      }
      if (data?.id) setNegotiations((prev) => upsertNegotiation(prev, data as Negotiation));
    } catch {
      setActionError("Não foi possível conectar ao servidor.");
    }
  };

  /** Registrar fechamento (lado do anúncio) ou desfazer acordo/fechamento (qualquer parte, com motivo). */
  const handleDealAction = async (negotiationId: string, action: "close" | "undo") => {
    let body: Record<string, string>;
    if (action === "close") {
      if (!confirm("Registrar o fechamento deste negócio? O imóvel sai da oferta (vendido/alugado) e as outras negociações são encerradas.")) return;
      const note = prompt("Observação do fechamento (opcional — ex.: escritura assinada, contrato assinado):") ?? "";
      body = note.trim() ? { note: note.trim() } : {};
    } else {
      const reason = prompt("Por que o negócio foi desfeito? (obrigatório — ex.: financiamento negado, vistoria reprovada)");
      if (reason === null) return;
      if (reason.trim().length < 5) { setActionError("Informe o motivo com pelo menos 5 caracteres."); return; }
      body = { reason: reason.trim() };
    }
    setActionError(null);
    try {
      const res = await authFetch(`${getPublicApiUrl()}/negotiations/${negotiationId}/${action}`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setActionError(data?.error ?? "Não foi possível concluir a ação. Tente novamente.");
        resync();
        return;
      }
      if (data?.id) setNegotiations((prev) => upsertNegotiation(prev, data as Negotiation));
    } catch {
      setActionError("Não foi possível conectar ao servidor.");
    }
  };

  const openNegotiationModal = (mode: NegotiationModalMode = "propose") => {
    if (mode === "propose" && pendingRound && openNegotiation && pendingRound.side !== viewerSide) {
      setNegotiationModal({ counterTo: { negotiation: openNegotiation, round: pendingRound } });
    } else {
      setNegotiationModal({ counterTo: null, mode });
    }
  };

  const handleRespond = async (
    kind: "bookings" | "offers",
    id: string,
    action: "approve" | "reject",
    messageId: string
  ) => {
    setActionError(null);
    setBusyRequestId(messageId);
    const error = await patchRequest(token, kind, id, action);
    setBusyRequestId(null);
    if (error) {
      setActionError(error);
      resync();
      return;
    }
    const resolvedType =
      kind === "bookings"
        ? action === "approve"
          ? "BOOKING_APPROVED"
          : "BOOKING_REJECTED"
        : action === "approve"
          ? "OFFER_APPROVED"
          : "OFFER_REJECTED";
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, type: resolvedType } : m)));
  };

  function renderCard(message: LocalChatMessage) {
    if (message.type === "NEGOTIATION_ROUND") {
      const meta = parseMetadata<{ negotiationId?: string; offerId?: string }>(message.metadata) ?? {};
      return (
        <NegotiationRoundCard
          negotiation={negotiations.find((n) => n.id === meta.negotiationId)}
          roundId={meta.offerId ?? ""}
          fallbackContent={message.content}
          viewerId={currentUser.id}
          viewerSide={viewerSide}
          canAct={canActOnNegotiation}
          canCounter={canCounter}
          onAction={handleRoundAction}
          onDealAction={isParticipant && !isAuditor ? handleDealAction : undefined}
          onCounter={(negotiation, round) => setNegotiationModal({ counterTo: { negotiation, round } })}
        />
      );
    }

    const canRespond = !isAuditor && conversation.canManage && isParticipant && !isClosed;
    const busy = busyRequestId === message.id;

    if (message.type.startsWith("OFFER_")) {
      const metadata = parseMetadata<{ value?: number; paymentMethod?: string; offerId?: string }>(message.metadata);
      return (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardIcon}>
              <Handshake size={15} />
            </span>
            <span className={styles.cardTitle}>Proposta de compra</span>
            {message.type === "OFFER_APPROVED" && <span className={`${styles.pill} ${styles.pillOk}`}>Aceita</span>}
            {message.type === "OFFER_REJECTED" && <span className={`${styles.pill} ${styles.pillBad}`}>Recusada</span>}
            {message.type === "OFFER_REQUEST" && <span className={`${styles.pill} ${styles.pillPending}`}>Pendente</span>}
          </div>
          {metadata?.value != null ? (
            <>
              <p className={styles.cardValue}>{formatPrice(Number(metadata.value))}</p>
              {metadata.paymentMethod && <p className={styles.cardMeta}>Pagamento: {metadata.paymentMethod}</p>}
            </>
          ) : (
            <p className={styles.cardMeta}>{message.content}</p>
          )}
          {message.type === "OFFER_REQUEST" && canRespond && metadata?.offerId && (
            <div className={styles.cardActions}>
              <button
                type="button"
                className={styles.approveButton}
                disabled={busy}
                onClick={() => handleRespond("offers", metadata.offerId!, "approve", message.id)}
              >
                Aceitar
              </button>
              <button
                type="button"
                className={styles.rejectButton}
                disabled={busy}
                onClick={() => handleRespond("offers", metadata.offerId!, "reject", message.id)}
              >
                Recusar
              </button>
            </div>
          )}
        </div>
      );
    }

    const metadata = parseMetadata<{ bookingId?: string; startDate?: string; endDate?: string }>(message.metadata);
    const nights =
      metadata?.startDate && metadata.endDate
        ? Math.round((new Date(metadata.endDate).getTime() - new Date(metadata.startDate).getTime()) / 86_400_000)
        : null;
    // A mensagem só guarda o desfecho (aprovada/recusada/cancelada); "finalizada" e "expirada"
    // dependem da data, então são derivadas aqui na hora de exibir.
    const isFinished =
      message.type === "BOOKING_APPROVED" && Boolean(metadata?.endDate) && isStayOver(metadata!.endDate!);
    const isExpired =
      message.type === "BOOKING_REQUEST" && Boolean(metadata?.startDate) && isCheckInOver(metadata!.startDate!);
    const isPending = message.type === "BOOKING_REQUEST" && !isExpired;

    return (
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <span className={styles.cardIcon}>
            <CalendarRange size={15} />
          </span>
          <span className={styles.cardTitle}>Solicitação de reserva</span>
          {message.type === "BOOKING_APPROVED" && !isFinished && (
            <span className={`${styles.pill} ${styles.pillOk}`}>Aprovada</span>
          )}
          {isFinished && <span className={`${styles.pill} ${styles.pillMuted}`}>Finalizada</span>}
          {isExpired && <span className={`${styles.pill} ${styles.pillMuted}`}>Expirada</span>}
          {message.type === "BOOKING_REJECTED" && <span className={`${styles.pill} ${styles.pillBad}`}>Recusada</span>}
          {message.type === "BOOKING_CANCELLED" && <span className={`${styles.pill} ${styles.pillMuted}`}>Cancelada</span>}
          {isPending && <span className={`${styles.pill} ${styles.pillPending}`}>Pendente</span>}
        </div>
        {metadata?.startDate && metadata.endDate ? (
          <div className={styles.dateRange}>
            <div>
              <span className={styles.dateLabel}>Check-in</span>
              <span className={styles.dateValue}>{formatDate(metadata.startDate)}</span>
            </div>
            <div>
              <span className={styles.dateLabel}>Check-out</span>
              <span className={styles.dateValue}>{formatDate(metadata.endDate)}</span>
            </div>
          </div>
        ) : (
          <p className={styles.cardMeta}>{message.content}</p>
        )}
        {nights !== null && nights > 0 && (
          <p className={styles.cardMeta}>
            {nights} {nights === 1 ? "noite" : "noites"}
          </p>
        )}
        {isPending && canRespond && metadata?.bookingId && (
          <div className={styles.cardActions}>
            <button
              type="button"
              className={styles.approveButton}
              disabled={busy}
              onClick={() => handleRespond("bookings", metadata.bookingId!, "approve", message.id)}
            >
              Aprovar
            </button>
            <button
              type="button"
              className={styles.rejectButton}
              disabled={busy}
              onClick={() => handleRespond("bookings", metadata.bookingId!, "reject", message.id)}
            >
              Recusar
            </button>
          </div>
        )}
        {isPending && !conversation.canManage && isParticipant && (
          <p className={styles.cardHint}>Aguardando resposta do anunciante.</p>
        )}
        {isExpired && <p className={styles.cardHint}>O período desta solicitação passou sem resposta.</p>}
        {isFinished && !conversation.canManage && isParticipant && (
          <p className={styles.cardHint}>
            Estadia finalizada. <Link href={`/imovel/${conversation.property.id}#avaliar`}>Avaliar o imóvel</Link>
          </p>
        )}
      </div>
    );
  }

  const operationType = conversation.property.operationType;

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <Link href={`/imovel/${conversation.property.id}`} className={styles.propertyLink}>
          {conversation.property.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={conversation.property.image} alt="" className={styles.propertyImage} />
          ) : (
            <span className={styles.propertyImage} />
          )}
          <div className={styles.propertyText}>
            <p className={styles.propertyName}>{conversation.property.name}</p>
            <p className={styles.propertyMeta}>
              {operationType && <span className={styles.operationTag}>{OPERATION_LABEL[operationType]}</span>}
              <span className={styles.propertyPrice}>
                {formatPrice(conversation.property.price)}
                {operationType ? PRICE_SUFFIX[operationType] : ""}
              </span>
            </p>
          </div>
        </Link>

        <div className={styles.headerActions}>
          {conversation.canReport && !isReported && (
            <button type="button" onClick={() => setReportForm({ reason: "HARASSMENT", details: "", error: null, sending: false })} className={styles.iconButton} title="Denunciar conversa" aria-label="Denunciar conversa">
              <Flag size={16} />
            </button>
          )}
          {conversation.canBlock && (
            <button type="button" onClick={handleBlock} disabled={busyAction} className={styles.iconButton} title="Bloquear">
              <Ban size={16} />
            </button>
          )}
          {conversation.block?.removableId && (
            <button type="button" onClick={handleUnblock} disabled={busyAction} className={`${styles.iconButton} ${styles.iconButtonActive}`} title="Desbloquear">
              <Ban size={16} />
            </button>
          )}
          {conversation.canClose && (
            <button type="button" onClick={handleClose} disabled={busyAction} className={styles.iconButton} title="Encerrar conversa">
              <Lock size={16} />
            </button>
          )}
          {isClosed && conversation.canReopen && (isAdmin || conversation.canManage) && (
            <button type="button" onClick={handleReopen} disabled={busyAction} className={styles.iconButton} title="Reabrir conversa">
              <Unlock size={16} />
            </button>
          )}
        </div>
      </div>

      {(canNegotiate || canCloseSale) && !hasAgreement && (
        <div className={styles.negotiateBar}>
          <span className={styles.negotiateText}>
            {needsBooking
              ? conversation.canManage
                ? "A negociação do valor abre quando o cliente solicitar as datas da estadia."
                : "Para negociar o valor, primeiro escolha as datas e solicite a estadia no anúncio."
              : waitingOnOther
              ? "Sua proposta está aguardando resposta."
              : pendingRound
                ? isSale && !conversation.canManage
                  ? "Há uma oferta esperando sua resposta — compre ou recuse no card."
                  : "Há uma proposta esperando sua resposta."
                : isSale && conversation.canManage
                  ? "Ofereça o imóvel ao comprador — use o botão ou digite /venda."
                  : isSale && !conversation.property.acceptsNegotiation
                    ? "Este anúncio não aceita negociação de valor, mas você pode comprar pelo valor anunciado (/comprar)."
                    : isSale
                      ? "Faça uma proposta (/proposta) ou compre pelo valor anunciado (/comprar)."
                      : "Este anúncio aceita negociação. Use o botão ou digite /proposta."}
          </span>
          <div className={styles.negotiateActions}>
            {needsBooking ? (
              !conversation.canManage && (
                <Link href={`/imovel/${conversation.property.id}`} onClick={closeSidebar} className={styles.offerButtonSecondary}>
                  <CalendarRange size={14} />
                  Escolher datas
                </Link>
              )
            ) : waitingOnOther ? (
              <button type="button" className={styles.offerButton} disabled>
                <Handshake size={14} />
                Aguardando
              </button>
            ) : pendingRound ? (
              canCounter && (
                <button type="button" onClick={() => openNegotiationModal()} className={styles.offerButton}>
                  <Handshake size={14} />
                  Contrapropor
                </button>
              )
            ) : isSale && conversation.canManage ? (
              <button type="button" onClick={() => openNegotiationModal("sale")} className={styles.offerButton}>
                <Handshake size={14} />
                Oferta de venda
              </button>
            ) : (
              <>
                {canNegotiate && (
                  <button
                    type="button"
                    onClick={() => openNegotiationModal()}
                    className={isSale ? styles.offerButtonSecondary : styles.offerButton}
                  >
                    <Handshake size={14} />
                    {isSale ? "Proposta" : "Fazer proposta"}
                  </button>
                )}
                {isSale && (
                  <button type="button" onClick={() => openNegotiationModal("buy")} className={styles.offerButton}>
                    Quero comprar
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {isReported && (
        <div className={styles.banner}>
          {isAdmin ? "Conversa com denúncia em análise pela moderação." : "Você denunciou esta conversa. A administração está analisando."}
        </div>
      )}
      {socket && !isConnected && (
        <div className={styles.connectionBanner}>
          <WifiOff size={14} />
          Reconectando… as mensagens novas aparecem assim que a conexão voltar.
        </div>
      )}

      <div className={styles.messagesArea}>
        <div className={styles.messages} ref={scrollRef} onScroll={handleScroll}>
          {hasOlder && messages.length > 0 && (
            <div className={styles.loadOlder}>
              <button type="button" onClick={loadOlder} disabled={olderState === "loading"}>
                {olderState === "loading" ? "Carregando…" : "Carregar mensagens anteriores"}
              </button>
              {olderState === "error" && <span role="alert">Não foi possível carregar. Tente de novo.</span>}
            </div>
          )}
          {messages.length === 0 && (
            <div className={styles.emptyConversation}>
              <p className={styles.emptyTitle}>Comece a conversa</p>
              <p className={styles.emptyText}>
                {isParticipant
                  ? `Envie uma mensagem sobre “${conversation.property.name}”.`
                  : "Nenhuma mensagem nesta conversa ainda."}
              </p>
            </div>
          )}

          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const next = messages[index + 1];
            const alignRight = isAuditor
              ? message.senderId === conversation.property.ownerId
              : isTeamViewer
                ? !!customerId && message.senderId !== customerId
                : message.senderId === currentUser.id;
            const newDay =
              !previous || new Date(previous.createdAt).toDateString() !== new Date(message.createdAt).toDateString();
            const isCard = CARD_TYPES.has(message.type);
            const groupedWithPrevious =
              !newDay &&
              !!previous &&
              previous.senderId === message.senderId &&
              !CARD_TYPES.has(previous.type) &&
              !isCard &&
              new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() < GROUP_WINDOW_MS;
            const groupedWithNext =
              !!next &&
              next.senderId === message.senderId &&
              !CARD_TYPES.has(next.type) &&
              !isCard &&
              new Date(next.createdAt).toDateString() === new Date(message.createdAt).toDateString() &&
              new Date(next.createdAt).getTime() - new Date(message.createdAt).getTime() < GROUP_WINDOW_MS;

            return (
              <Fragment key={message.clientId ?? message.id}>
                {newDay && (
                  <div className={styles.daySeparator}>
                    <span>{formatDayLabel(message.createdAt)}</span>
                  </div>
                )}
                {SYSTEM_TYPES.has(message.type) ? (
                  <div
                    className={styles.systemNotice}
                    data-unread-message-id={message.senderId !== currentUser.id && !message.isRead ? message.id : undefined}
                  >
                    {message.type === "CONVERSATION_CLOSED" ? <Lock size={13} /> : <Unlock size={13} />}
                    <span>{message.content}</span>
                    <time>{formatTime(message.createdAt)}</time>
                  </div>
                ) : (
                <div
                  data-unread-message-id={message.senderId !== currentUser.id && !message.isRead ? message.id : undefined}
                  className={[
                    styles.messageRow,
                    alignRight ? styles.messageRowMine : "",
                    groupedWithPrevious ? styles.messageRowGrouped : "",
                  ].join(" ")}
                >
                  {isCard ? (
                    <div className={styles.cardWrapper}>
                      {isAuditor && <p className={styles.senderLabelOutside}>{message.sender.name}</p>}
                      {renderCard(message)}
                      <p className={styles.cardTime}>{formatTime(message.createdAt)}{message.senderId === currentUser.id && !message.localStatus && <Receipt isRead={message.isRead} skin={skin} className={styles.receipt} />}</p>
                    </div>
                  ) : (
                    <div
                      className={[
                        styles.bubble,
                        alignRight ? styles.bubbleMine : "",
                        groupedWithPrevious ? styles.bubbleGroupedTop : "",
                        groupedWithNext ? styles.bubbleGroupedBottom : "",
                        message.localStatus === "failed" ? styles.bubbleFailed : "",
                      ].join(" ")}
                    >
                      {isAuditor && !groupedWithPrevious && <p className={styles.senderLabel}>{message.sender.name}</p>}
                      <p className={styles.content}>{message.content}</p>
                      {(!groupedWithNext || message.senderId === currentUser.id) && (
                        <p className={styles.time}>
                          {message.localStatus === "sending" ? "Enviando…" : formatTime(message.createdAt)}
                          {message.senderId === currentUser.id && !message.localStatus && <Receipt isRead={message.isRead} skin={skin} className={styles.receipt} />}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                )}
                {message.localStatus === "failed" && (
                  <div className={styles.failedRow}>
                    <span>Não enviada.</span>
                    <button type="button" onClick={() => retryMessage(message)} className={styles.retryLink}>
                      <RotateCcw size={12} />
                      Tentar de novo
                    </button>
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>

        {showJumpToLatest && (
          <button type="button" className={styles.jumpButton} onClick={jumpToLatest}>
            <ArrowDown size={14} />
            Novas mensagens
          </button>
        )}
      </div>

      {actionError && <p className={styles.sendError}>{actionError}</p>}

      {isBlocked && !isAuditor ? (
        <div className={styles.closedNotice}>
          <p>Não é possível enviar mensagens nesta conversa.</p>
          {conversation.block?.removableId && (
            <button type="button" onClick={handleUnblock} disabled={busyAction} className={styles.closedNoticeAction}>
              Desbloquear
            </button>
          )}
        </div>
      ) : isClosed ? (
        <div className={styles.closedNotice}>
          <p>
            {conversation.closedBy === "LISTING"
              ? conversation.canManage
                ? "Você encerrou esta conversa. O cliente não pode enviar mensagens até ela ser reaberta."
                : "Esta conversa foi encerrada pela imobiliária."
              : "Esta conversa foi encerrada pela administração."}
          </p>
          {conversation.canReopen && isParticipant && !conversation.canManage && (
            <button type="button" onClick={handleReopen} disabled={busyAction} className={styles.closedNoticeAction}>
              Reabrir conversa
            </button>
          )}
        </div>
      ) : isTeamViewer ? (
        <p className={styles.closedNotice}>Você está acompanhando este atendimento como gestor (apenas leitura). Quem responde ao cliente é o corretor responsável.</p>
      ) : isAuditor ? (
        <p className={styles.closedNotice}>Você está visualizando no modo auditoria (apenas leitura).</p>
      ) : isParticipant ? (
        <div className={styles.commandMenuWrapper}>
          {showCommandMenu && (
            <div className={styles.commandMenu} role="listbox">
              {matchingCommands.map((command, index) => (
                <button
                  key={command.trigger}
                  type="button"
                  role="option"
                  aria-selected={index === commandMenuIndex}
                  className={`${styles.commandMenuItem} ${index === commandMenuIndex ? styles.commandMenuItemActive : ""}`}
                  onMouseEnter={() => setCommandMenuIndex(index)}
                  onClick={() => handleSelectCommand(command)}
                >
                  <span className={styles.commandMenuTrigger}>
                    {command.trigger}
                    {command.argument && <span className={styles.commandMenuArg}> {command.argument}</span>}
                  </span>
                  <span className={styles.commandMenuLabel}>{command.label}</span>
                  <span className={styles.commandMenuDescription}>{command.description}</span>
                </button>
              ))}
            </div>
          )}
          {proposalDraft && (
            <div className={styles.proposalHint}>
              {proposalDraft.kind === "propose" && proposalDraft.parsed.value === null ? (
                <p className={styles.proposalHintText}>
                  Digite o valor{isSale ? " e, se quiser, a forma de pagamento" : ""} — ex.:{" "}
                  <code>
                    {proposalDraft.command} 450000{isSale ? " financiamento" : ""}
                  </code>
                </p>
              ) : (
                <p className={styles.proposalHintText}>
                  <Handshake size={14} />
                  {proposalDraft.kind === "buy"
                    ? "Compra pelo valor anunciado de"
                    : proposalDraft.kind === "sale"
                      ? `Oferta de venda${proposalDraft.parsed.value === null ? " pelo valor do anúncio" : ""} de`
                      : /^\/contra/i.test(proposalDraft.command) || pendingRound
                        ? "Contraproposta de"
                        : "Proposta de"}{" "}
                  <strong>
                    {formatBRL(
                      proposalDraft.kind === "buy"
                        ? conversation.property.price
                        : proposalDraft.parsed.value ?? conversation.property.price
                    )}
                    {operationType === "MONTHLY_RENT" ? "/mês" : ""}
                  </strong>
                  {isSale && proposalDraft.parsed.paymentMethod && <> · {proposalDraft.parsed.paymentMethod}</>}
                  {operationType !== "DAILY_RENT" && proposalDraft.kind !== "buy" && proposalDraft.parsed.value !== null && (
                    <span className={styles.proposalHintMuted}>
                      {deltaText(proposalDraft.parsed.value, conversation.property.price)}
                    </span>
                  )}
                </p>
              )}
              {proposalDraft.kind === "buy" &&
                proposalDraft.parsed.value !== null &&
                proposalDraft.parsed.value !== conversation.property.price && (
                  <p className={styles.proposalHintError}>
                    /comprar usa o valor anunciado. Para outro valor, use /proposta.
                  </p>
                )}
              {proposalDraft.parsed.unknownMethod && !partialMethod && (
                <p className={styles.proposalHintError}>
                  Forma de pagamento não reconhecida: “{proposalDraft.parsed.unknownMethod}”.
                </p>
              )}
              {isSale && (
                <div className={styles.proposalChips}>
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      className={`${styles.proposalChip} ${
                        proposalDraft.parsed.paymentMethod === method ? styles.proposalChipActive : ""
                      }`}
                      onClick={() => fillPaymentMethod(method)}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              )}
              {(proposalDraft.parsed.value !== null || proposalDraft.kind !== "propose") && !proposalDraft.parsed.unknownMethod && (
                <p className={styles.proposalHintMuted}>Enter para enviar · a outra parte tem 48h para responder</p>
              )}
            </div>
          )}
          {sendError && <p className={styles.sendError}>{sendError}</p>}
          <form onSubmit={handleSend} className={styles.inputRow}>
            <div className={styles.inputWrap}>
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleInputKeyDown}
                placeholder={other ? `Mensagem para ${other.name}` : "Escreva uma mensagem"}
                className={styles.input}
                aria-label="Mensagem"
              />
              {/* Sugestão do autocomplete em cinza logo depois do texto digitado — Tab aceita. */}
              {ghostSuffix && (
                <div className={styles.inputGhost} aria-hidden="true">
                  <span className={styles.inputGhostTyped}>{input}</span>
                  <span className={styles.inputGhostSuggestion}>{ghostSuffix}</span>
                  <kbd className={styles.inputGhostKey}>Tab</kbd>
                </div>
              )}
            </div>
            <button type="submit" className={styles.sendButton} aria-label="Enviar" disabled={!input.trim()}>
              <Send size={17} />
            </button>
          </form>
          <p className={styles.inputHint}>
            Enter envia · Shift+Enter quebra linha
            {conversation.availableCommands.length > 0 && " · digite / para propostas e comandos"}
          </p>
        </div>
      ) : null}

      {reportForm && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true" aria-labelledby="report-title">
          <form className={styles.modalContent} onSubmit={submitReport}>
            <h2 id="report-title" className={styles.modalTitle}>Denunciar conversa</h2>
            <p className={styles.modalHint}>
              A administração passa a ter acesso a esta conversa para analisar. A outra pessoa não é avisada da denúncia.
            </p>
            <label className={styles.modalLabel} htmlFor="report-reason">Motivo</label>
            <select
              id="report-reason"
              className={styles.modalInput}
              value={reportForm.reason}
              onChange={(e) => setReportForm({ ...reportForm, reason: e.target.value })}
            >
              {REPORT_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
            <label className={styles.modalLabel} htmlFor="report-details">O que aconteceu? (opcional)</label>
            <textarea
              id="report-details"
              className={styles.modalInput}
              rows={4}
              maxLength={1000}
              value={reportForm.details}
              onChange={(e) => setReportForm({ ...reportForm, details: e.target.value })}
            />
            {reportForm.error && <p className={styles.modalHint} role="alert">{reportForm.error}</p>}
            <div className={styles.modalActions}>
              <button type="button" className={styles.modalCancelButton} onClick={() => setReportForm(null)} disabled={reportForm.sending}>
                Cancelar
              </button>
              <button type="submit" className={styles.modalSubmitButton} disabled={reportForm.sending}>
                {reportForm.sending ? "Enviando…" : "Enviar denúncia"}
              </button>
            </div>
          </form>
        </div>
      )}

      {negotiationModal && (
        <NegotiationModal
          operationType={conversation.property.operationType}
          listingPrice={conversation.property.price}
          counterTo={negotiationModal.counterTo}
          mode={negotiationModal.mode}
          onClose={() => setNegotiationModal(null)}
          onSubmit={handleSubmitRound}
        />
      )}

      {showReopenPrompt && !isBlocked && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true" aria-labelledby="reopen-title">
          <div className={styles.modalContent}>
            <h2 id="reopen-title" className={styles.modalTitle}>Conversa encerrada</h2>
            <p className={styles.modalHint}>
              A imobiliária encerrou este atendimento e não é possível enviar novas mensagens. Quer reabrir a
              conversa com a imobiliária? Ela será avisada.
            </p>
            <div className={styles.modalActions}>
              <button type="button" className={styles.modalCancelButton} onClick={() => setReopenPromptDismissed(true)} disabled={busyAction}>
                Agora não
              </button>
              <button type="button" className={styles.modalSubmitButton} onClick={handleReopen} disabled={busyAction}>
                {busyAction ? "Reabrindo…" : "Reabrir conversa"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
