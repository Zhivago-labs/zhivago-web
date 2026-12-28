import type { ConversationListItem } from "./chat-api";

/** Mensagens não lidas da caixa em uso (o servidor já devolve só a caixa pedida). */
export function unreadMessages(items: ConversationListItem[]) {
  return items.reduce((count, item) => count + (item._count?.messages ?? 0), 0);
}
