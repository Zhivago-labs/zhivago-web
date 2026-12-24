import Link from "next/link";
import { requireWorkspace, workspaceFetch } from "@/lib/workspace";
import type { ActionItem, ActionQueue } from "@/lib/action-queue";
import { avatarTone, initials, fmtAge, fmtDateTime } from "@/components/workspace/workspace-ui";
import { ClaimLeadButton } from "@/components/dashboard/ClaimLeadButton";
import { Calendar, ChatBubble, CheckCircle, Sparks, UserXmark } from "@/components/icons";
import { LinkPending } from "@/components/workspace/navigation-status";
import styles from "@/components/workspace/Workspace.module.css";
import queue from "./page.module.css";

export const metadata = { title: "Pendências" };

const BACK = encodeURIComponent("/empresa/precisa-de-mim");
const SLA_LABELS: Record<string, string> = { PENDING: "no prazo", AT_RISK: "prazo perto de vencer", OVERDUE: "prazo de 4 h vencido" };
const TODAY_LABELS: Record<string, string> = { TASK: "Tarefa", VISIT: "Visita", EXTERNAL: "Fora do site" };
const time = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

function Row({ item, canClaim }: { item: ActionItem; canClaim: boolean }) {
  const lead = item.leadId ? `/imobiliaria/leads/${item.leadId}?back=${BACK}` : null;
  let when: string;
  if (item.kind === "WAITING") when = `escreveu ${fmtAge(item.at)}${item.overdue ? " · mais de 4 h sem resposta" : ""}`;
  else if (item.kind === "FIRST_CONTACT") when = `recebida ${fmtAge(item.at)}${item.sla && SLA_LABELS[item.sla] ? ` · ${SLA_LABELS[item.sla]}` : ""}`;
  else if (item.kind === "UNASSIGNED") when = `na fila ${fmtAge(item.at)}`;
  else when = item.overdue ? `venceu ${fmtDateTime(item.at)}` : `hoje às ${time(item.at)}`;
  return (
    <li className={queue.item} data-overdue={item.overdue ? "" : undefined}>
      <span className={styles.avatar} data-tone={avatarTone(item.name)} aria-hidden="true">{initials(item.name)}</span>
      <span className={queue.text}>
        <strong>{item.name}{TODAY_LABELS[item.kind] && <span className={queue.tag}>{TODAY_LABELS[item.kind]}</span>}</strong>
        {item.detail && <span className={queue.detail}>{item.kind === "WAITING" ? `“${item.detail}”` : item.detail}</span>}
        <span className={queue.meta}>
          {[item.listing, when, item.responsible ? `com ${item.responsible}` : null].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className={queue.actions}>
        {item.conversationId && <Link className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`} href={`/empresa/mensagens?c=${item.conversationId}`}>Responder</Link>}
        {item.kind === "UNASSIGNED" && canClaim && item.leadId && <ClaimLeadButton leadId={item.leadId} />}
        {item.kind === "UNASSIGNED" && !canClaim && <Link className={`${styles.btn} ${styles.btnSmall}`} href="/empresa/contatos?view=unassigned">Atribuir</Link>}
        {lead && <Link className={`${styles.btn} ${styles.btnSmall}`} href={lead}>Abrir ficha</Link>}
        {item.externalContactId && <Link className={`${styles.btn} ${styles.btnSmall}`} href="/empresa/contatos?view=external">Ver contato</Link>}
      </span>
    </li>
  );
}

function Section({ title, hint, tone, icon: Icon, count, items, empty, canClaim }: {
  title: string; hint: string; tone: string; icon: typeof Sparks; count: number; items: ActionItem[]; empty: string; canClaim: boolean;
}) {
  return (
    <section className={styles.panel} aria-labelledby={`q-${tone}`}>
      <div className={styles.panelHead}>
        <div><span className={styles.metricIcon} data-tone={tone}><Icon width={18} height={18} aria-hidden="true" /></span><div><h2 id={`q-${tone}`}>{title}</h2><p>{hint}</p></div></div>
        <span className={styles.count} data-tone={tone}>{count}</span>
      </div>
      {items.length ? <ul className={queue.list}>{items.map((item) => <Row key={item.id} item={item} canClaim={canClaim} />)}</ul> : <p className={styles.empty}>{empty}</p>}
      {count > items.length && <p className={styles.muted}>Mostrando os {items.length} mais antigos de {count}.</p>}
    </section>
  );
}

/**
 * "Pendências": um lugar para decidir e agir. Junta, do mais urgente ao menos, quem está
 * esperando resposta, oportunidades novas sem primeiro contato, o que está sem responsável e o que
 * vence hoje — cada item leva à conversa ou à ficha. Gestão alterna entre a própria carteira e a equipe.
 */
export default async function ActionQueuePage({ searchParams }: { searchParams: Promise<{ escopo?: string }> }) {
  const { token } = await requireWorkspace("/empresa/precisa-de-mim");
  const params = await searchParams;
  const team = params.escopo === "equipe";
  const data = await workspaceFetch<ActionQueue>(token, `/organizations/action-queue${team ? "?scope=team" : ""}`).catch(() => null);

  if (!data) {
    return <main className={styles.page}>
      <div className={styles.header}><div><h1>Pendências</h1></div></div>
      <section className={styles.panel} role="alert">
        <h2>Não foi possível carregar a fila agora</h2>
        <p className={styles.muted}>Isso não quer dizer que não há nada pendente. Tente de novo em instantes.</p>
        <p style={{ marginTop: 12 }}><Link className={`${styles.btn} ${styles.btnSmall}`} href="/empresa/precisa-de-mim">Tentar novamente<LinkPending /></Link></p>
      </section>
    </main>;
  }

  const { sections: s } = data;
  const isTeam = data.scope === "team";
  return <main className={styles.page}>
    <div className={styles.header}>
      <div>
        <h1>Pendências</h1>
        <p className={styles.muted}>
          {data.total === 0 ? "Nada pendente agora." : `${data.total} ${data.total === 1 ? "item pede" : "itens pedem"} ação`}
          {isTeam ? " na equipe" : ""} · atualizado às {time(data.generatedAt)}
        </p>
      </div>
    </div>
    {data.canSwitchScope && (
      <nav className={styles.tabs} aria-label="Escopo">
        <Link href="/empresa/precisa-de-mim" aria-current={!isTeam ? "page" : undefined}>Comigo<LinkPending /></Link>
        <Link href="/empresa/precisa-de-mim?escopo=equipe" aria-current={isTeam ? "page" : undefined}>Toda a equipe<LinkPending /></Link>
      </nav>
    )}
    {data.total === 0 && (
      <section className={`${styles.panel} ${queue.allClear}`}>
        <CheckCircle width={28} height={28} aria-hidden="true" />
        <div><h2>Tudo em dia</h2><p className={styles.muted}>Ninguém esperando resposta e nada vencendo hoje. Novas mensagens e oportunidades aparecem aqui.</p></div>
      </section>
    )}
    <Section title="Clientes esperando resposta" hint="A última mensagem da conversa é do cliente." tone="red" icon={ChatBubble}
      count={s.waiting.count} items={s.waiting.items} empty="Ninguém esperando resposta." canClaim={data.canClaim} />
    <Section title="Sem primeiro contato" hint="Oportunidades com responsável que ainda não tiveram contato (prazo de 4 h)." tone="accent" icon={Sparks}
      count={s.firstContact.count} items={s.firstContact.items} empty="Todas as oportunidades já tiveram primeiro contato." canClaim={data.canClaim} />
    {s.unassigned.visible && (
      <Section title="Sem responsável" hint={data.canClaim ? "Assuma para atender ou deixe para a gestão distribuir." : "Defina quem atende."} tone="amber" icon={UserXmark}
        count={s.unassigned.count} items={s.unassigned.items} empty="Nenhuma oportunidade sem responsável." canClaim={data.canClaim} />
    )}
    <Section title="Para hoje" hint="Tarefas, visitas e retornos de contatos de fora do site vencidos ou de hoje." tone="violet" icon={Calendar}
      count={s.today.count} items={s.today.items} empty="Nada marcado para hoje." canClaim={data.canClaim} />
  </main>;
}
