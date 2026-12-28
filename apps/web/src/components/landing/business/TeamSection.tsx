import shared from "../shared.module.css";
import { TeamDemo } from "./TeamDemo";
import styles from "./TeamSection.module.css";

export function TeamSection() {
  return (
    <section className={styles.section} id="crm" aria-labelledby="crm-title">
      <div className={shared.wrap}>
        <div className={styles.head}>
          <h2 id="crm-title" className={shared.sectionTitle}>Seu time, conectado.</h2>
          <p className={styles.sub}>
            Um CRM feito para o dia a dia da imobiliária. Todo mundo sabe quem atende, o que falta responder e em que
            etapa cada negócio está.
          </p>
        </div>
        <TeamDemo />
        <p className={styles.note}>Demonstração com pessoas, imóveis e números de exemplo.</p>
      </div>
    </section>
  );
}
