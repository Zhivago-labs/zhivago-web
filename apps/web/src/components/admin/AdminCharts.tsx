import type { ReactNode } from "react";
import { Calendar } from "@/components/icons";
import { number } from "./AdminUI";
import styles from "@/app/admin/page.module.css";

const labels = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const fullLabels = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

export function reportMonths(now = new Date()) {
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const first = new Date(end);
  first.setUTCMonth(first.getUTCMonth() - 6);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1));
    return {
      key: date.toISOString().slice(0, 7),
      label: labels.format(date).replace(".", ""),
      fullLabel: fullLabels.format(date),
    };
  });
}

type Point = { label: string; fullLabel: string; value: number; secondary?: number };

export function ActivityChart({
  title, description, data, format = number.format, legend, range = "Últimos 6 meses",
}: {
  title: string; description: string; data: Point[]; format?: (value: number) => string; legend?: ReactNode; range?: string;
}) {
  const max = Math.max(...data.map(({ value, secondary }) => value + (secondary ?? 0)), 0);
  const scale = Math.max(4, Math.ceil(max / 4) * 4);
  return (
    <section className={styles.panel} aria-label={title}>
      <div className={styles.panelHeader}>
        <div><h2>{title}</h2><p>{description}</p></div>
        <span className={styles.range}><Calendar size={15} />{range}</span>
      </div>
      <div className={styles.chart}>
        <div className={styles.chartScale} aria-hidden="true">
          {[1, 0.75, 0.5, 0.25, 0].map((part) => <span key={part}>{format(scale * part)}</span>)}
        </div>
        <div className={styles.chartPlot}>
          <div className={styles.chartGrid} aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <ol className={styles.chartBars}>
            {data.map(({ label, fullLabel, value, secondary }) => {
              const summary = `${fullLabel}: ${format(value + (secondary ?? 0))}`;
              return (
                <li key={fullLabel} tabIndex={0} aria-label={summary} className={styles.chartColumn}>
                  <div className={styles.barSlot} aria-hidden="true">
                    <span className={styles.barTip}>{format(value + (secondary ?? 0))}</span>
                    {!!secondary && <i className={styles.barSecondary} style={{ height: `${secondary / scale * 100}%` }} />}
                    {value > 0 && <i className={styles.barPrimary} style={{ height: `${value / scale * 100}%` }} />}
                    {value === 0 && !secondary && <i className={styles.barZero} />}
                  </div>
                  <span className={styles.chartMonth} aria-hidden="true">{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <footer className={styles.chartFooter}>
        {legend}
        {max === 0 && <span>Sem movimentações no período</span>}
      </footer>
    </section>
  );
}
