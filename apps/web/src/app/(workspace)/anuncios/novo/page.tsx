import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeft } from "@/components/icons";
import { getAuthenticatedWorkspace } from "@/lib/workspace";
import { NewListingForm } from "@/components/listings/NewListingForm";
import { getOrganizationBuildings } from "@/lib/organizations-api";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Anunciar imóvel | Zhivago" };

export default async function NewListingPage() {
  const { user, token, membership: myOrg } = await getAuthenticatedWorkspace("/anuncios/novo");

  // Esta página anuncia em nome da imobiliária; sem vínculo, o anúncio é da pessoa.
  if (!myOrg && user.role !== "ADMIN") redirect("/meus-anuncios/novo");
  // Etapas de empreendimento + atendimento/CRM do assistente só existem pra conta de organização.
  const buildings = myOrg ? await getOrganizationBuildings(token) : [];

  if (!myOrg || !["OWNER", "ADMIN", "BROKER"].includes(myOrg.role)) {
    return (
      <main className={styles.main}>
        <p className={styles.restricted}>{myOrg ? <>Seu papel não permite criar anúncios pela {myOrg.organization.name}. Se o imóvel é seu, <Link href="/meus-anuncios/novo">anuncie pelo seu perfil pessoal</Link>.</> : "Seu papel não permite criar anúncios."}</p>
      </main>
    );
  }

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Link href="/empresa/imoveis" className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Voltar aos imóveis da imobiliária</span>
        </Link>
        <div>
          <h1 className={styles.title}>Novo anúncio da imobiliária</h1>
          <p className={styles.subtitle}>Preencha em poucas etapas. Você pode salvar um rascunho e continuar depois.</p>
        </div>
      </header>

      <NewListingForm
        userId={user.id}
        userName={user.name}
        myOrg={myOrg}
        buildings={buildings.map((b) => ({ id: b.id, name: b.name, address: b.address }))}
      />
    </main>
  );
}
