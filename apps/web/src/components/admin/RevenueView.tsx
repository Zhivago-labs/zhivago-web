import { BadgeCheck, Download, Handshake, House, Wallet } from "@/components/icons";
import { getAdminRevenue } from "@/lib/admin-api";
import { ActivityChart, reportMonths } from "./AdminCharts";
import { currency, Records } from "./AdminUI";
import styles from "@/app/admin/page.module.css";

const chartCurrency = new Intl.NumberFormat("pt-BR", { notation: "compact", style: "currency", currency: "BRL" });
const csvNumber = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const brl = (cents: number) => cents / 100;

/**
 * Financeiro: valores ACORDADOS e fechamentos REGISTRADOS, calculados no servidor em centavos a
 * partir dos eventos comerciais (lib/commercial-metrics.ts). Não é receita da plataforma — o
 * Zhivago não intermedia pagamento. Venda (total) e locação mensal (por mês) nunca são somadas.
 */
export async function RevenueView({ token }: { token: string }) {
  const m = await getAdminRevenue(token);
  const months = reportMonths().map((month) => {
    const b = m.monthly[month.key];
    return {
      ...month,
      value: brl(b?.dailyRentCents ?? 0),
      secondary: brl(b?.saleAgreedCents ?? 0),
      saleClosed: brl(b?.saleClosedCents ?? 0),
      monthlyAgreed: brl(b?.monthlyRentAgreedCents ?? 0),
      monthlyClosed: brl(b?.monthlyRentClosedCents ?? 0),
    };
  });
  const t = m.totals;
  const metrics = [
    { label: `Reservas confirmadas (${t.confirmedBookings})`, value: brl(t.dailyRentCents), icon: House, tone: "blue" },
    { label: `Vendas — valor acordado (${t.saleAgreements})`, value: brl(t.saleAgreedCents), icon: Handshake, tone: "accent" },
    { label: `Vendas — fechamento registrado (${t.saleClosings})`, value: brl(t.saleClosedCents), icon: BadgeCheck, tone: "positive" },
    { label: `Locação mensal acordada, por mês (${t.monthlyAgreements})`, value: brl(t.monthlyRentAgreedCents), icon: Wallet, tone: "accent" },
  ];
  const legacyTotal = m.legacy.bookingsWithoutConfirmationDate + m.legacy.bookingsWithoutLockedTotal + m.legacy.agreementsWithoutDate;

  const csv = [
    "Mês;Reservas confirmadas (BRL, total da estadia);Vendas - valor acordado (BRL);Vendas - fechamento registrado (BRL);Locação mensal acordada (BRL/mês);Locação mensal fechada (BRL/mês)",
    ...months.map((r) => [r.key, ...[r.value, r.secondary, r.saleClosed, r.monthlyAgreed, r.monthlyClosed].map(csvNumber.format)].join(";")),
  ].join("\r\n");
  const rows = [...months].reverse().map((r) => ({
    id: r.key,
    cells: [r.fullLabel, currency.format(r.value), currency.format(r.secondary), currency.format(r.saleClosed),
      `${currency.format(r.monthlyAgreed)}/mês`, `${currency.format(r.monthlyClosed)}/mês`],
  }));

  return (
    <div className={styles.stack}>
      <div className={styles.metrics}>
        {metrics.map(({ label, value, icon: Icon, tone }) => (
          <div className={styles.metric} key={label}>
            <span className={styles.tileIcon} data-tone={tone}><Icon size={20} /></span>
            <strong>{currency.format(value)}</strong><span>{label}</span>
          </div>
        ))}
      </div>
      {legacyTotal > 0 && (
        <p className={styles.muted} role="note">
          Inclui registros anteriores à correção, calculados por regra de legado:{" "}
          {[
            m.legacy.bookingsWithoutConfirmationDate > 0 && `${m.legacy.bookingsWithoutConfirmationDate} reserva(s) sem data de confirmação (usa a data do pedido)`,
            m.legacy.bookingsWithoutLockedTotal > 0 && `${m.legacy.bookingsWithoutLockedTotal} reserva(s) sem total travado (preço × noites)`,
            m.legacy.agreementsWithoutDate > 0 && `${m.legacy.agreementsWithoutDate} acordo(s) sem data de aceite (usa a última atualização) — legado a revisar`,
          ].filter(Boolean).join("; ")}.
        </p>
      )}
      <ActivityChart title="Reservas confirmadas e vendas acordadas por mês" description="Totais em reais; locação mensal fica na tabela (unidade por mês)"
        data={months} format={chartCurrency.format}
        legend={<><span><i className={styles.legendDot} /> Reservas</span><span><i className={styles.legendDotAlt} /> Vendas acordadas</span></>} />
      <div className={styles.sectionSummary}>
        <span className={styles.muted}>
          Valores acordados entre as partes, não receita da plataforma. Reservas pelo mês da confirmação, acordos pelo mês do aceite e fechamentos pelo mês do registro.
        </span>
        <a href={`data:text/csv;charset=utf-8,${encodeURIComponent("﻿" + csv)}`} download="zhivago-valores-acordados.csv"
          className={styles.secondaryButton}><Download size={17} /> Baixar CSV</a>
      </div>
      <Records title="Detalhamento mensal" total={rows.length}
        columns={["Mês", "Reservas", "Vendas acordadas", "Vendas fechadas", "Locação acordada", "Locação fechada"]}
        rows={rows} empty="Nenhum período disponível" />
    </div>
  );
}
