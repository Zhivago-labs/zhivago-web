import type { ReactNode } from "react";
import { ChevronDown } from "@/components/icons";
import shared from "./shared.module.css";
import styles from "./FaqSection.module.css";

export interface FaqItem { q: string; a: ReactNode }

/** <details> nativo: abre pelo teclado, funciona sem JavaScript e a resposta fica no HTML. */
export function FaqSection({ items, title = "Perguntas frequentes" }: { items: FaqItem[]; title?: string }) {
  return (
    <section className={shared.section} id="faq" aria-labelledby="faq-title">
      <div className={`${shared.wrap} ${styles.inner}`}>
        <h2 id="faq-title" className={shared.sectionTitle}>{title}</h2>
        <div className={styles.list}>
          {items.map((item) => (
            <details key={item.q} className={styles.item}>
              <summary>
                <span>{item.q}</span>
                <ChevronDown size={20} aria-hidden="true" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
