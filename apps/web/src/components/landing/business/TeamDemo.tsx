"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { CrmFrame } from "./CrmFrame";
import { LeadCard } from "./LeadCard";
import { DEMO_LISTINGS, LEADS, STAGES, type DemoListing } from "./demo-data";
import styles from "./TeamDemo.module.css";

const TABS = [
  { key: "funil", side: "funil", label: "Funil", title: "Funil de oportunidades", text: "Veja a carteira por etapa e perceba o que está parado antes que esfrie." },
  { key: "conversas", side: "conversas", label: "Conversas", title: "Conversas", text: "As mensagens dos anúncios ficam em um só lugar, cada uma com o imóvel ao lado." },
  { key: "distribuicao", side: "equipe", label: "Distribuição de leads", title: "Distribuição de leads", text: "Primeiro atende o responsável pelo imóvel. Sem ele, você decide: fila ou rodízio." },
  { key: "fichas", side: "fichas", label: "Fichas de interesse", title: "Fichas de interesse", text: "Envie um link sobre o imóvel e receba o contato preenchido pelo próprio cliente." },
  { key: "pendencias", side: "pendencias", label: "Pendências", title: "Pendências", text: "Uma lista do que precisa de resposta agora, sem procurar tela por tela." },
  { key: "equipe", side: "equipe", label: "Equipe e métricas", title: "Equipe e métricas", text: "Cada função com o acesso certo, e números para conversar com o time." },
] as const;
type TabKey = (typeof TABS)[number]["key"];

/** Abas de demonstração do CRM. Tudo é estado local com dados de exemplo: nada fala com a API. */
export function TeamDemo() {
  const [active, setActive] = useState<TabKey>("funil");
  const refs = useRef<Partial<Record<TabKey, HTMLButtonElement | null>>>({});
  const tab = TABS.find((item) => item.key === active)!;

  const onKeyDown = (event: KeyboardEvent) => {
    const index = TABS.findIndex((item) => item.key === active);
    const next = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: TABS.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const key = TABS[(next + TABS.length) % TABS.length]!.key;
    setActive(key);
    refs.current[key]?.focus();
  };

  return (
    <div className={styles.demo}>
      <div className={styles.tabs} role="tablist" aria-label="Partes do CRM" onKeyDown={onKeyDown}>
        {TABS.map((item) => (
          <button
            key={item.key}
            ref={(element) => { refs.current[item.key] = element; }}
            type="button"
            role="tab"
            id={`crm-tab-${item.key}`}
            aria-selected={item.key === active}
            aria-controls="crm-panel"
            tabIndex={item.key === active ? 0 : -1}
            onClick={() => setActive(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div id="crm-panel" role="tabpanel" aria-labelledby={`crm-tab-${active}`} tabIndex={0} className={styles.panel}>
        <p className={styles.benefit}>{tab.text}</p>
        <CrmFrame active={tab.side} title={tab.title} className={styles.frame}>
          {active === "funil" && <Funnel />}
          {active === "conversas" && <Talks />}
          {active === "distribuicao" && <Distribution />}
          {active === "fichas" && <Forms />}
          {active === "pendencias" && <Queue />}
          {active === "equipe" && <Team />}
        </CrmFrame>
      </div>
    </div>
  );
}

function Funnel() {
  const [stage, setStage] = useState(0);
  const leads = LEADS.map((lead, index) => (index === 0 ? { ...lead, stage } : lead));
  const last = stage === STAGES.length - 1;
  return (
    <>
      <div className={styles.toolbar}>
        <p aria-live="polite">Mariana Silva está em <strong>{STAGES[stage]}</strong></p>
        <button type="button" className={styles.action} onClick={() => setStage(last ? 0 : stage + 1)}>
          {last ? "Voltar ao início" : "Avançar etapa"}
        </button>
      </div>
      <div className={styles.columns}>
        {STAGES.map((name, index) => (
          <div key={name} className={styles.column}>
            <p>{name}</p>
            {leads.filter((lead) => lead.stage === index).map((lead) => (
              <LeadCard key={lead.name} lead={lead} highlight={lead.name === "Mariana Silva"} />
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

const TALKS: { name: string; listing: DemoListing; time: string; messages: { mine?: boolean; text: string }[] }[] = [
  { name: "Mariana Silva", listing: "piscina", time: "10:24", messages: [
    { text: "Gostaria de agendar uma visita. Pode ser sábado?" }, { mine: true, text: "Pode, sim! Sábado às 10h, combinado?" }, { text: "Combinado, obrigada." } ] },
  { name: "Rafael Costa", listing: "jardim", time: "09:51", messages: [
    { text: "Vocês aceitam proposta nessa casa?" }, { mine: true, text: "Aceitamos. Você pode enviar o valor por aqui mesmo." } ] },
  { name: "Carla Mendes", listing: "sala", time: "Ontem", messages: [
    { text: "Podem me enviar a lista de documentos?" }, { mine: true, text: "Claro, já te mando." } ] },
];

function Talks() {
  const [index, setIndex] = useState(0);
  const talk = TALKS[index]!;
  const listing = DEMO_LISTINGS[talk.listing];
  return (
    <div className={styles.talks}>
      <ul className={styles.people}>
        {TALKS.map((item, position) => (
          <li key={item.name}>
            <button type="button" aria-pressed={position === index} onClick={() => setIndex(position)}>
              <strong>{item.name}</strong><time>{item.time}</time>
              <span>{item.messages[0]!.text}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.thread} aria-live="polite">
        <div className={styles.linked}>
          <Image src={listing.image} placeholder="blur" alt="" width={56} height={42} sizes="56px" />
          <span><strong>{talk.name}</strong>{listing.name}</span>
        </div>
        {talk.messages.map((message) => <p key={message.text} data-mine={message.mine ?? false}>{message.text}</p>)}
      </div>
    </div>
  );
}

const BROKERS = ["Luciana", "André", "Bruno"];

function Distribution() {
  const [mode, setMode] = useState<"queue" | "rotation">("rotation");
  const [arrived, setArrived] = useState(0);
  const [queue, setQueue] = useState(0);
  const [counts, setCounts] = useState([3, 2, 2]);
  const [last, setLast] = useState("Simule a chegada de um interesse em um imóvel sem responsável.");

  const simulate = () => {
    if (mode === "queue") {
      setQueue(queue + 1);
      setLast("Foi para a fila “Sem responsável”. A gestão atribui a alguém.");
      return;
    }
    const next = arrived % BROKERS.length;
    setArrived(arrived + 1);
    setCounts(counts.map((count, index) => (index === next ? count + 1 : count)));
    setLast(`Atribuído a ${BROKERS[next]}. O próximo vai para ${BROKERS[(next + 1) % BROKERS.length]}.`);
  };

  return (
    <>
      <fieldset className={styles.modes}>
        <legend>Quando não houver responsável direto</legend>
        <label><input type="radio" name="demo-mode" checked={mode === "queue"} onChange={() => setMode("queue")} />Deixar na fila para a gestão</label>
        <label><input type="radio" name="demo-mode" checked={mode === "rotation"} onChange={() => setMode("rotation")} />Rodízio entre a equipe</label>
      </fieldset>
      <div className={styles.toolbar}>
        <p aria-live="polite">{last}</p>
        <button type="button" className={styles.action} onClick={simulate}>Simular interesse</button>
      </div>
      <ul className={styles.rows}>
        {BROKERS.map((name, index) => <li key={name}><strong>{name}</strong><span>Recebendo</span><b>{counts[index]} em aberto</b></li>)}
        <li><strong>Sem responsável</strong><span>Fila</span><b>{queue} em aberto</b></li>
      </ul>
    </>
  );
}

const FORMS = [
  { name: "Mariana Silva", listing: "Casa com piscina", state: "Recebida", detail: "Prefere visitar sábado de manhã", tone: "ok" },
  { name: "Paulo Dias", listing: "Casa na vila", state: "Aguardando resposta", detail: "Link gerado hoje", tone: "warn" },
  { name: "Carla Mendes", listing: "Casa de pé-direito duplo", state: "Vencida", detail: "Gere uma nova ficha", tone: "off" },
];
function Forms() {
  return (
    <ul className={styles.rows}>
      {FORMS.map((form) => (
        <li key={form.name}><strong>{form.name}<small>{form.listing}</small></strong><span>{form.detail}</span><b data-tone={form.tone}>{form.state}</b></li>
      ))}
    </ul>
  );
}

const QUEUE = [
  { title: "Clientes esperando resposta", item: "Rafael Costa", detail: "Casa com jardim, escreveu há 35 min" },
  { title: "Sem primeiro contato", item: "Mariana Silva", detail: "Casa com piscina, no prazo de 4 h" },
  { title: "Sem responsável", item: "Beatriz Lima", detail: "Casa na vila, na fila há 20 min" },
  { title: "Para hoje", item: "Carla Mendes", detail: "Visita às 16h, com Luciana" },
];
function Queue() {
  return (
    <ul className={styles.queue}>
      {QUEUE.map((row) => <li key={row.title}><h3>{row.title}</h3><strong>{row.item}</strong><span>{row.detail}</span></li>)}
    </ul>
  );
}

// Conferido com as regras do servidor (OWNER/ADMIN/MANAGER/BROKER/ASSISTANT).
const ROLES = [
  { role: "Proprietário e Administrador", text: "Equipe, aprovação de anúncios, vitrine e configurações." },
  { role: "Gerente", text: "Vê todo o funil, distribui a fila e acompanha métricas." },
  { role: "Corretor", text: "Cadastra imóveis e atende as próprias oportunidades." },
  { role: "Assistente", text: "Consulta o funil da equipe, sem gerenciar." },
];
const METRICS = [
  { value: "18", label: "Entradas no período" },
  { value: "1,4 h", label: "Mediana da 1ª resposta" },
  { value: "5", label: "Aguardando 1ª resposta" },
];
function Team() {
  return (
    <>
      <dl className={styles.metrics}>
        {METRICS.map((metric) => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}
      </dl>
      <ul className={styles.rows} data-wide="true">
        {ROLES.map((item) => <li key={item.role}><strong>{item.role}</strong><span>{item.text}</span></li>)}
      </ul>
    </>
  );
}
