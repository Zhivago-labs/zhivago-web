import type { ChatMessage } from "./chat-api";
import { authFetch } from "@/lib/browser-token";

/** Histórico do chat em páginas (P1 · Resposta previsível com bases maiores). */
export const MESSAGE_PAGE_SIZE = 50;
export interface MessagePage { messages: ChatMessage[]; hasMore: boolean; nextBefore: string | null }

/** As 50 mais recentes, ou as 50 anteriores a `before` (id de mensagem), em ordem de envio. */
export async function fetchMessagePage(apiUrl: string, token: string, conversationId: string, before?: string): Promise<MessagePage | null> {
  const qs = new URLSearchParams({ limit: String(MESSAGE_PAGE_SIZE) });
  if (before) qs.set("before", before);
  const res = await authFetch(`${apiUrl}/conversations/${conversationId}/messages?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json();
}
