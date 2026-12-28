import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "@/components/icons";
import { requireAuth } from "@/lib/session";
import { NewListingForm } from "@/components/listings/NewListingForm";
import styles from "@/app/(workspace)/anuncios/novo/page.module.css";

export const metadata: Metadata = { title: "Anunciar imóvel próprio" };

/** Anúncio em nome da pessoa, mesmo para quem também faz parte de uma imobiliária. */
export default async function NewPersonalListingPage() {
  const { user } = await requireAuth("/meus-anuncios/novo");
  if (user.role === "ADMIN") redirect("/imoveis");
  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Link href="/meus-anuncios" className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Voltar aos meus anúncios</span>
        </Link>
        <div>
          <h1 className={styles.title}>Anuncie seu imóvel no Zhivago</h1>
          <p className={styles.subtitle}>Preencha em poucas etapas. Você pode salvar um rascunho e continuar depois.</p>
        </div>
      </header>
      <NewListingForm userId={user.id} userName={user.name} myOrg={null} buildings={[]} />
    </main>
  );
}
