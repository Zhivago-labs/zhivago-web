import Link from "next/link";
import shared from "../shared.module.css";
import styles from "./FinalCta.module.css";

export function FinalCta({ signedIn }: { signedIn: boolean }) {
  return (
    <section className={styles.section} aria-labelledby="final-title">
      <div className={`${shared.wrap} ${styles.inner}`}>
        <h2 id="final-title" className={shared.sectionTitle}>Coloque a sua carteira, a sua marca e o seu time no mesmo lugar.</h2>
        <div className={styles.actions}>
          <Link href="/cadastro?tipo=imobiliaria" className={shared.btnWhite}>Criar conta de imobiliária</Link>
          {!signedIn && <Link href="/login" className={styles.login}>Já tenho conta, entrar</Link>}
        </div>
      </div>
    </section>
  );
}
