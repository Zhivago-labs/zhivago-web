import Image from "next/image";
import Link from "next/link";
import shared from "./shared.module.css";
import { PHOTOS } from "./photos";
import styles from "./ListYourPropertySection.module.css";

const STEPS = [
  { title: "Cadastre", text: "Fotos, preço e características do imóvel." },
  { title: "Publique", text: "O anúncio de pessoa física entra na busca sem fila de aprovação." },
  { title: "Converse", text: "Os interessados chegam nas suas mensagens." },
];

/** Chamada para proprietários (pessoa física). A de imobiliárias é outra seção, com outro destino. */
export function ListYourPropertySection() {
  return (
    <section className={styles.section} id="anunciar" aria-labelledby="owners-title">
      <div className={styles.photo}>
        <Image
          src={PHOTOS.jardim} placeholder="blur"
          alt="Casa branca de janelas azuis e amarelas com jardim e vasos de planta na entrada"
          fill
          sizes="(max-width: 860px) 100vw, 50vw"
        />
      </div>
      <div className={`${shared.wrap} ${styles.inner}`}>
        <div className={styles.copy}>
          <h2 id="owners-title" className={shared.sectionTitle}>Tem um imóvel para anunciar?</h2>
          <p className={shared.sectionSub}>Se você é o proprietário, publique por conta própria. Anunciar é gratuito.</p>
          <ol className={styles.steps}>
            {STEPS.map((step) => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
          <Link href="/anuncios/novo" className={shared.btnPink}>Anunciar imóvel</Link>
        </div>
      </div>
    </section>
  );
}
