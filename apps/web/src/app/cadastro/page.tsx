import type { Metadata } from "next";
import Link from "next/link";
import { X } from "@/components/icons";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { SiteFooter } from "@/components/SiteFooter";
import { AuthBackgroundPreload } from "@/components/auth/AuthBackgroundPreload";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Criar conta | Zhivago",
};

type Props = { searchParams: Promise<{ next?: string; tipo?: string }> };

export default async function RegisterPage({ searchParams }: Props) {
  const { next, tipo } = await searchParams;

  return (
    <main className={styles.main}>
      <AuthBackgroundPreload />
      <div className={styles.contentArea}>
        <div className={styles.authCard}>
          <div className={styles.cardHeader}>
            <Link href="/" className={styles.closeButton} title="Voltar para a página inicial">
              <X size={20} />
            </Link>
          </div>
          <div className={styles.cardBody}>
            {/* ?tipo=imobiliaria: quem escolheu "Criar conta de imobiliária" já começa no perfil certo. */}
            <RegisterForm next={next} initialType={tipo === "imobiliaria" ? "AGENCY" : "INDIVIDUAL"} />
          </div>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
