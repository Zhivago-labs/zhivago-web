import { ArrowRight, ChatBubble, Handshake, Home, Users } from "@/components/icons";
import shared from "../shared.module.css";
import styles from "./JourneySection.module.css";

const STEPS = [
  { icon: Home, title: "Anúncio", text: "Publique a carteira no marketplace." },
  { icon: ChatBubble, title: "Contato", text: "Receba e organize o interesse." },
  { icon: Users, title: "Corretor", text: "Atribua oportunidades à equipe." },
  { icon: Handshake, title: "Negociação", text: "Acompanhe até o fechamento." },
];

// Como cada entrada é tratada de verdade no servidor: ver ensureLeadDetailed (kind INTENT para o
// clique no WhatsApp) e ExternalContact (fichas e formulário da vitrine).
const ORIGINS = [
  { title: "Mensagem no chat", text: "A conversa acontece no Zhivago e já abre uma oportunidade no funil, ligada ao imóvel." },
  { title: "Clique no WhatsApp", text: "Quando a pessoa está conectada, o clique fica registrado como intenção. Não conta como atendimento, e a conversa segue no seu WhatsApp." },
  { title: "Ficha ou formulário", text: "A ficha é um link que você envia sobre um imóvel e já volta para o responsável. O formulário da vitrine chega para a gestão distribuir." },
];

export function JourneySection() {
  return (
    <section className={styles.section} aria-labelledby="journey-title">
      <div className={shared.wrap}>
        <h2 id="journey-title" className={shared.srOnly}>Do anúncio à negociação</h2>
        <ol className={styles.steps}>
          {STEPS.map(({ icon: Icon, title, text }, index) => (
            <li key={title}>
              <Icon size={34} strokeWidth={1.5} aria-hidden="true" className={styles.icon} />
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
              {index < STEPS.length - 1 && <ArrowRight size={22} aria-hidden="true" className={styles.arrow} />}
            </li>
          ))}
        </ol>
        <div className={styles.origins}>
          <h3>Cada contato entra pelo que ele é</h3>
          <dl>
            {ORIGINS.map((item) => (
              <div key={item.title}>
                <dt>{item.title}</dt>
                <dd>{item.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
