import { redirect } from "next/navigation";
import { inboxHref } from "@/lib/workspace";

/** Mensagens da pessoa: abrem na gaveta. As da imobiliária ficam em /empresa/mensagens. */
export default async function InboxPage() {
  redirect(await inboxHref());
}
