import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "@/components/icons";
import { getAuthenticatedWorkspace } from "@/lib/workspace";
import { ImportListingsForm } from "@/components/listings/ImportListingsForm";
import styles from "../listing-form.module.css";

export const metadata: Metadata = { title: "Importar anúncios em lote" };

export default async function ImportListingsPage() {
  const { user, membership } = await getAuthenticatedWorkspace("/anuncios/importar");

  const back = user.role === "ADMIN" ? { href: "/imoveis", label: "Voltar aos imóveis" } : membership ? { href: "/empresa/imoveis", label: "Voltar aos imóveis da imobiliária" } : { href: "/dashboard", label: "Voltar ao dashboard" };

  if (membership ? !["OWNER", "ADMIN", "BROKER"].includes(membership.role) : user.accountType !== "AGENCY") {
    return (
      <main className={styles.main}>
        <Link href={back.href} className={styles.backLink}>
          <ArrowLeft size={15} />
          {back.label}
        </Link>
        <p>Seu acesso não permite importar anúncios. A importação exige permissão para criar imóveis na imobiliária.</p>
      </main>
    );
  }

  return (
    <main className={styles.main}>
      <Link href={back.href} className={styles.backLink}>
        <ArrowLeft size={15} />
        {back.label}
      </Link>
      <h1 className={styles.title}>Importar anúncios em lote</h1>
      <ImportListingsForm />
    </main>
  );
}
