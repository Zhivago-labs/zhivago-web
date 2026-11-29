import { requireWorkspace } from "@/lib/workspace";
import { WhatsAppInbox } from "@/components/whatsapp/WhatsAppInbox";

export const metadata = { title: "Conversas" };

/**
 * Central de Conversas da imobiliária (formato WhatsApp Web). A lista vem do mesmo provedor em
 * tempo real do chat; `?c=` abre uma conversa direto (links de Contatos, da ficha e do /inbox).
 * O antigo `?openChat=` continua aceito.
 */
export default async function Messages({ searchParams }: { searchParams: Promise<{ c?: string; openChat?: string }> }) {
  const { membership } = await requireWorkspace("/empresa/mensagens");
  const params = await searchParams;
  const legacy = params.openChat && params.openChat !== "true" ? params.openChat : null;
  return <WhatsAppInbox initialConversationId={params.c ?? legacy} companyName={membership.organization.name} />;
}
