import Link from "next/link";
import { BadgeCheck, ClipboardCheck, MessageCircle } from "@/components/icons";
import shared from "./shared.module.css";
import styles from "./PublishingRulesSection.module.css";

// Só o que o produto realmente faz hoje — ver moderação (listings/admin controllers) e o selo
// de verificação do ListingCard (apenas imobiliárias aprovadas).
const ITEMS = [
  {
    icon: ClipboardCheck,
    title: "Quem publica",
    text: "Pessoas físicas publicam diretamente. Anúncios de imobiliárias passam pela aprovação da própria equipe.",
  },
  {
    icon: BadgeCheck,
    title: "O que o selo significa",
    text: "Ele identifica imobiliárias verificadas pela equipe Zhivago. Não garante a autenticidade de cada imóvel.",
  },
  {
    icon: MessageCircle,
    title: "Com quem você fala",
    text: "Direto com quem anuncia, pelo chat, sem precisar trocar telefone antes.",
  },
];

export function PublishingRulesSection() {
  return (
    <section className={styles.section} aria-labelledby="rules-title">
      <div className={shared.wrap}>
        <h2 id="rules-title" className={styles.title}>Bom saber antes de visitar</h2>
        <ul className={styles.grid}>
          {ITEMS.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon size={26} aria-hidden="true" className={styles.icon} />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
        <p className={styles.links}>
          Leia os <Link href="/termos">termos de uso</Link> e a <Link href="/privacidade">política de privacidade</Link>.
        </p>
      </div>
    </section>
  );
}
