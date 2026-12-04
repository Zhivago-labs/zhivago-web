import { Download, Handshake, House, Wallet } from "@/components/icons";
import { getAdminRevenue } from "@/lib/admin-api";
import { ActivityChart, reportMonths } from "./AdminCharts";
import { currency, Records } from "./AdminUI";
import styles from "@/app/admin/page.module.css";

const chartCurrency = new Intl.NumberFormat("pt-BR", { notation: "compact", style: "currency", currency: "BRL" });
const csvNumber = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });

export async function RevenueView({ token }: { token: string }) {
  const revenue = await getAdminRevenue(token);
  const months = reportMonths().map((month) => ({
    ...month, value: revenue.monthly[month.key]?.rental ?? 0, secondary: revenue.monthly[month.key]?.sales ?? 0,
  }));
  const metrics = [
    { label: "Volume total (GMV)", value: revenue.totalRevenue, icon: Wallet, tone: "accent" },
    { label: "Reservas confirmadas", value: revenue.totalRentalRevenue, icon: House, tone: "blue" },
    { label: "Propostas de venda aceitas", value: revenue.totalSalesRevenue, icon: Handshake, tone: "positive" },
  ];
  const csv = [
    "Mês;Reservas confirmadas (BRL);Vendas aceitas (BRL);Total (BRL)",
    ...months.map(({ key, value, secondary }) => [key, ...[value, secondary, value + secondary].map(csvNumber.format)].join(";")),
  ].join("\r\n");
  const rows = [...months].reverse().map(({ key, fullLabel, value, secondary }) => ({
    id: key, cells: [fullLabel, currency.format(value), currency.format(secondary), <strong key="total">{currency.format(value + secondary)}</strong>],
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
      <ActivityChart title="Volume transacionado por mês" description="Composição do volume por tipo de transação"
        data={months} format={chartCurrency.format}
        legend={<><span><i className={styles.legendDot} /> Reservas</span><span><i className={styles.legendDotAlt} /> Vendas</span></>} />
      <div className={styles.sectionSummary}>
        <span className={styles.muted}>Valores agrupados pelo mês de criação da reserva ou proposta.</span>
        <a href={`data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFF" + csv)}`} download="zhivago-volume-mensal.csv"
          className={styles.secondaryButton}><Download size={17} /> Baixar CSV</a>
      </div>
      <Records title="Detalhamento mensal" total={rows.length} columns={["Mês", "Reservas", "Vendas", "Total"]} rows={rows} empty="Nenhum período disponível" />
    </div>
  );
}
