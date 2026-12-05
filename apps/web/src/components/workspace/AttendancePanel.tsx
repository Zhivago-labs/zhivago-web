import type { AttendanceMetrics } from "@/lib/workspace-types";
import { GraphUp, Clock } from "@/components/icons";
import styles from "./Workspace.module.css";
import panel from "./AttendancePanel.module.css";

/** Horas → texto curto: "35 min", "2,5 h", "3 dias". */
function duration(hours: number | null): string {
  if (hours === null) return "—";
  // Lido como "em até X": abaixo de 1 min, "em até 1 min" continua verdadeiro.
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${hours.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`;
  return `${Math.round(hours / 24)} dias`;
}

/** `base` 0 = linha só com o número (sem barra nem percentual sobre oportunidades). */
function Stage({ label, value, base, hint }: { label: string; value: number; base: number; hint?: string }) {
  const pct = base ? Math.round((value / base) * 100) : 0;
  return (
    <li className={panel.stage}>
      <span className={panel.stageLabel}>{label}{hint && <small>{hint}</small>}</span>
      {base > 0 ? <span className={styles.bar} aria-hidden="true"><i style={{ width: `${Math.min(100, (value / base) * 100)}%` }} /></span> : <span aria-hidden="true" />}
      <span className={panel.stageValue}><b>{value}</b>{base > 0 && <small>{pct}%</small>}</span>
    </li>
  );
}

/**
 * Intenção e atendimento, separados: o que o cliente fez (clique, mensagem) não se mistura com o
 * que a equipe fez (resposta, atendimento, proposta, aceite, fechamento). Clique no WhatsApp que não
 * virou conversa aparece à parte e não conta como oportunidade. Tempos medidos desde a entrada do
 * cliente e, à parte, desde a atribuição ao responsável.
 */
export function AttendancePanel({ data, days }: { data: AttendanceMetrics; days: string }) {
  const base = data.opportunities;
  return (
    <section className={styles.panel} aria-labelledby="attendance-title">
      <div className={styles.panelHead}>
        <div><span className={styles.metricIcon} data-tone="blue"><GraphUp width={18} height={18} aria-hidden="true" /></span>
          <div><h2 id="attendance-title">Interesse e atendimento</h2><p>Oportunidades que entraram nos últimos {days} dias. Percentuais sobre {base} {base === 1 ? "oportunidade" : "oportunidades"}.</p></div>
        </div>
      </div>
      <div className={panel.grid}>
        <div>
          <h3 className={panel.groupTitle}>O que o cliente fez</h3>
          <ul className={panel.stages}>
            <Stage label="Clicou no WhatsApp" value={data.clicks} base={0} hint={data.intentOnly ? `${data.intentOnly} só clicaram — não contam como oportunidade` : "nenhum clique ficou sem conversa"} />
            <Stage label="Mandou a primeira mensagem" value={data.firstMessage} base={base} />
          </ul>
        </div>
        <div>
          <h3 className={panel.groupTitle}>O que a equipe fez</h3>
          <ul className={panel.stages}>
            <Stage label="Respondeu (primeiro contato)" value={data.responded} base={base} hint={data.withoutResponse ? `${data.withoutResponse} ainda sem resposta` : undefined} />
            <Stage label="Atendeu por telefone/WhatsApp" value={data.externalConfirmed} base={base} hint="registrado como “falei com o cliente”" />
            <Stage label="Proposta ou pedido de reserva" value={data.proposal} base={base} />
            <Stage label="Aceite (acordo ou reserva confirmada)" value={data.agreement} base={base} />
            <Stage label="Fechamento (ganha)" value={data.won} base={base} />
          </ul>
        </div>
      </div>
      <div className={panel.times}>
        <Clock width={18} height={18} aria-hidden="true" />
        <div>
          <p><strong>Tempo até a primeira resposta</strong></p>
          <p>Desde a entrada do cliente: metade em até <b>{duration(data.hoursFromEntry.median)}</b>, 90% em até <b>{duration(data.hoursFromEntry.p90)}</b>.</p>
          <p>Desde a atribuição ao responsável: metade em até <b>{duration(data.hoursFromAssignment.median)}</b>, 90% em até <b>{duration(data.hoursFromAssignment.p90)}</b>.</p>
          <p className={styles.muted}>{data.hoursFromEntry.samples ? `Base: ${data.hoursFromEntry.samples} ${data.hoursFromEntry.samples === 1 ? "oportunidade respondida" : "oportunidades respondidas"}. A diferença entre os dois tempos é a espera por um responsável.` : "Ainda sem respostas no período."}</p>
        </div>
      </div>
    </section>
  );
}
