import Link from "next/link";
import { requireWorkspace, workspaceFetch } from "@/lib/workspace";
import type { ShowcaseEditorData } from "@/lib/showcase-api";
import { ShowcaseEditor } from "@/components/showcase/ShowcaseEditor";
import { siteOrigin } from "@/components/showcase/ShowcasePublicPage";
import styles from "@/components/workspace/Workspace.module.css";

export const metadata = { title: "Minha vitrine" };

/**
 * Minha vitrine (Gestão): aparência, blocos e divulgação da página pública da imobiliária, com
 * rascunho, prévia e publicação. Só proprietário e administração; o servidor confere de novo em cada
 * leitura e gravação. Os dados da empresa continuam em Configurações › Imobiliária.
 */
export default async function ShowcaseEditorPage() {
  const { token, membership } = await requireWorkspace("/empresa/vitrine");
  if (!["OWNER", "ADMIN"].includes(membership.role)) {
    return <main className={styles.page}><div className={styles.emptyState}>
      <strong>Só o proprietário ou a administração da imobiliária editam a vitrine.</strong>
      <span>Peça a um deles para fazer a alteração.</span>
      <Link className={styles.linkAction} href="/empresa">Voltar ao início</Link>
    </div></main>;
  }
  const data = await workspaceFetch<ShowcaseEditorData>(token, "/organizations/showcase");
  return <ShowcaseEditor initial={data} token={token} origin={(await siteOrigin()) ?? "https://zhivago.com.br"} />;
}
