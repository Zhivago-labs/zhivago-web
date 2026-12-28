import shared from "../shared.module.css";
import styles from "./StartSection.module.css";

const STEPS = [
  { title: "Crie a imobiliária", text: "Nome fantasia, e-mail e senha. O CRECI é opcional no cadastro." },
  { title: "Configure a equipe", text: "Convide por e-mail ou envie um código. Você aprova quem entra e define a função." },
  { title: "Publique um imóvel", text: "Cadastre um a um ou importe uma planilha CSV. O anúncio vai ao ar depois da aprovação da equipe." },
  { title: "Personalize sua vitrine", text: "Escolha o template, ajuste cores e blocos e compartilhe o endereço." },
];

export function StartSection() {
  return (
    <section className={`${shared.section} ${styles.section}`} aria-labelledby="start-title">
      <div className={shared.wrap}>
        <h2 id="start-title" className={shared.sectionTitle}>Como começar</h2>
        <ol className={styles.steps}>
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span aria-hidden="true">{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
