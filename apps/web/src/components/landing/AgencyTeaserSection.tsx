import Image from "next/image";
import Link from "next/link";
import shared from "./shared.module.css";
import { PHOTOS } from "./photos";
import styles from "./AgencyTeaserSection.module.css";

/** Chamada curta para o produto B2B — o detalhe fica em /para-imobiliarias. */
export function AgencyTeaserSection() {
  return (
    <section className={styles.section} aria-labelledby="agency-title">
      <div className={`${shared.wrap} ${styles.inner}`}>
        <div>
          <h2 id="agency-title" className={shared.sectionTitle}>Você tem uma imobiliária?</h2>
          <p className={styles.text}>
            Publique a carteira, tenha uma vitrine com a sua marca e acompanhe cada interessado com a equipe no CRM.
          </p>
          <Link href="/para-imobiliarias" className={shared.btnWhite}>Conhecer o Zhivago para imobiliárias</Link>
        </div>
        <div className={styles.photo}>
          <Image src={PHOTOS.fachada} placeholder="blur" alt="Fachada de casa contemporânea em pedra e madeira" fill sizes="(max-width: 860px) 100vw, 40vw" />
        </div>
      </div>
    </section>
  );
}
