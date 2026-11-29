import { redirect } from "next/navigation";
import { getWorkspaceSession } from "@/lib/workspace";
import { getSessionUser } from "@/lib/session";

export default async function InboxPage() {
  const { membership } = await getWorkspaceSession();
  // Imobiliária usa a central de Conversas (formato WhatsApp).
  if (membership) redirect("/empresa/mensagens");
  const user = await getSessionUser();
  // Chat abre via ChatSidebar/?openChat, montado no layout raiz de toda rota — precisa cair
  // numa página que não faça outro redirect por cima, senão o parâmetro se perde no caminho.
  const isAgencyAccount = user?.accountType === "AGENCY" && user.role !== "ADMIN";
  redirect(isAgencyAccount ? "/dashboard?openChat=true" : "/imoveis?openChat=true");
}
