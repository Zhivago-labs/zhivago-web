import { redirect } from "next/navigation";
import { inboxHref } from "@/lib/workspace";

/** Link de uma conversa (avisos, e-mails): abre na caixa a que ela pertence. */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(await inboxHref((await params).id));
}
