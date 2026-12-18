import Link from "next/link";
import { Upload, Plus } from "@/components/icons";
import { requireWorkspace } from "@/lib/workspace";
import { getOrganizationListings, getMyAssignedListings } from "@/lib/organizations-api";
import { CompactListings } from "@/components/workspace/CompactListings";
import styles from "@/components/workspace/Workspace.module.css";
export const metadata = { title: "Imóveis da imobiliária" };
export default async function Properties() {
  const { token, user, membership } = await requireWorkspace("/empresa/imoveis");
  const orgWide = ["OWNER", "ADMIN", "MANAGER", "ASSISTANT"].includes(membership.role);
  const canCreate = ["OWNER", "ADMIN", "BROKER"].includes(membership.role);
  const listings = orgWide ? await getOrganizationListings(token) : await getMyAssignedListings(token);
  return <main className={styles.page}>
    <div className={styles.header}>
      <div><h1>Imóveis</h1><p className={styles.muted}>{orgWide ? "Portfólio da imobiliária" : "Anúncios sob sua responsabilidade"}.</p></div>
      {canCreate && <div className={styles.actions}><Link href="/anuncios/importar" className={styles.btn}><Upload width={17} height={17} aria-hidden="true" />Importar em lote</Link><Link href="/anuncios/novo" className={`${styles.btn} ${styles.btnPrimary}`}><Plus width={18} height={18} aria-hidden="true" />Novo anúncio</Link></div>}
    </div>
    <CompactListings listings={listings} role={membership.role} userId={user.id}>
      <details className={styles.inventoryHelp}>
        <summary>Como interpretar os status e responsáveis</summary>
        <p><strong>Publicação</strong> indica se o anúncio está no ar. <strong>Disponibilidade</strong> indica se o imóvel ainda pode ser negociado. A verificação da imobiliária se refere aos documentos conferidos pela Zhivago.</p>
        <p>O responsável pelo anúncio pode ser diferente de quem atende a oportunidade.</p>
      </details>
    </CompactListings>
  </main>;
}
