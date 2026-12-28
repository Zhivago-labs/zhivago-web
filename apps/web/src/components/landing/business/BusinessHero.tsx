import Image from "next/image";
import Link from "next/link";
import { MapPin, Search } from "@/components/icons";
import shared from "../shared.module.css";
import { CrmFrame } from "./CrmFrame";
import { LeadCard } from "./LeadCard";
import { DEMO_AGENCY, LEADS, STAGES } from "./demo-data";
import { PHOTOS } from "../photos";
import styles from "./BusinessHero.module.css";

export function BusinessHero({ signedIn }: { signedIn: boolean }) {
  return (
    <header className={styles.hero}>
      <div className={`${shared.wrap} ${styles.inner}`}>
        <div className={styles.copy}>
          <h1 className={styles.title}>Sua imobiliária, do primeiro interesse ao fechamento.</h1>
          <p className={styles.sub}>Marketplace, vitrine própria e CRM integrado.</p>
          <div className={styles.ctas}>
            <Link href="/cadastro?tipo=imobiliaria" className={shared.btnPink}>Criar conta de imobiliária</Link>
            <a href="#crm" className={shared.btnOutline}>Ver como funciona</a>
          </div>
          {!signedIn && (
            <p className={styles.login}>Já tem conta? <Link href="/login">Entrar</Link></p>
          )}
        </div>

        <figure className={styles.stage}>
          <div role="img" aria-label={`Exemplo do CRM com o funil de oportunidades, uma conversa sobre a Casa com piscina e a vitrine da ${DEMO_AGENCY} com o mesmo imóvel`}>
            <div aria-hidden="true">
              <CrmFrame active="funil" title="Funil de oportunidades" className={styles.crm}>
                <div className={styles.columns}>
                  {STAGES.slice(0, 3).map((stage, index) => (
                    <div key={stage} className={styles.column}>
                      <p>{stage}</p>
                      {LEADS.filter((lead) => lead.stage === index).map((lead) => (
                        <LeadCard key={lead.name} lead={lead} highlight={index === 0} eager />
                      ))}
                    </div>
                  ))}
                </div>
                <div className={styles.talk}>
                  <strong>Mariana Silva</strong>
                  <span>Casa com piscina</span>
                  <p>Gostaria de agendar uma visita. Pode ser sábado?</p>
                </div>
              </CrmFrame>
              <div className={styles.showcase}>
                <p className={styles.bar}>{DEMO_AGENCY}<span>Imóveis</span><span>Contato</span></p>
                <div className={styles.cover}>
                  <Image src={PHOTOS.piscina} placeholder="blur" alt="" fill sizes="(max-width: 760px) 80vw, 400px" loading="eager" />
                  <p>Encontre seu lugar.</p>
                  <div className={styles.search}><MapPin size={15} />Cidade ou bairro<b><Search size={15} /></b></div>
                </div>
              </div>
            </div>
          </div>
          <figcaption className={shared.note}>Telas ilustrativas, com pessoas e imóveis de exemplo.</figcaption>
        </figure>
      </div>
    </header>
  );
}
