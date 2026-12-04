import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Search, Layers } from "@/components/icons";
import { adminHref, initials, type AdminQuery, type AdminView } from "./admin-navigation";
import styles from "@/app/admin/page.module.css";

export const number = new Intl.NumberFormat("pt-BR");
export const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" });
export const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

export type Tone = "positive" | "warning" | "danger" | "neutral" | "accent";
export type Option = { value: string; label: string };

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <span className={styles.badge} data-tone={tone}><i aria-hidden="true" />{children}</span>;
}

export function Identity({ name, detail, avatar }: { name: string; detail?: string | null; avatar?: boolean }) {
  return (
    <div className={styles.identity}>
      {avatar && <span className={styles.avatar} aria-hidden="true">{initials(name)}</span>}
      <div><strong>{name}</strong>{detail && <small>{detail}</small>}</div>
    </div>
  );
}

export function Filters({
  view, label, param, options, current, query = {},
}: {
  view: AdminView; label: string; param: string; options: readonly Option[]; current: string; query?: AdminQuery;
}) {
  return (
    <nav className={styles.filters} aria-label={label}>
      {options.map(({ value, label }) => (
        <Link key={value} href={adminHref(view, { ...query, [param]: value })}
          aria-current={current === value ? "true" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function SearchForm({
  view, query, search, placeholder, children, clearQuery = query,
}: {
  view: AdminView; query: AdminQuery; search: string; placeholder: string; children?: ReactNode; clearQuery?: AdminQuery;
}) {
  return (
    <form action="/admin" className={styles.searchForm} role="search">
      <input type="hidden" name="view" value={view} />
      {Object.entries(query).map(([name, value]) =>
        value === "" || value === undefined ? null : <input type="hidden" key={name} name={name} value={value} />,
      )}
      <label className={styles.searchField}>
        <Search size={17} aria-hidden="true" />
        <input key={search} type="search" name="q" defaultValue={search} placeholder={placeholder}
          aria-label={placeholder} maxLength={120} />
      </label>
      {children}
      <button className={styles.secondaryButton} type="submit">{children ? "Aplicar" : "Buscar"}</button>
      {search && <Link href={adminHref(view, clearQuery)} className={styles.textLink}>Limpar busca</Link>}
    </form>
  );
}

export function Empty({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}><Layers size={22} aria-hidden="true" /></span>
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
      {children}
    </div>
  );
}

export function Pagination({
  view, query = {}, page, totalPages,
}: {
  view: AdminView; query?: AdminQuery; page: number; totalPages: number;
}) {
  const last = Math.max(totalPages, 1);
  if (page === 1 && last === 1) return null;
  return (
    <nav className={styles.pagination} aria-label="Paginação">
      {page > 1 ? (
        <Link href={adminHref(view, { ...query, page: Math.min(page - 1, last) })} className={styles.secondaryButton}>
          <ArrowLeft size={15} /> Anterior
        </Link>
      ) : <span />}
      <span>Página {Math.min(page, last)} de {last}</span>
      {page < last ? (
        <Link href={adminHref(view, { ...query, page: page + 1 })} className={styles.secondaryButton}>
          Próxima <ArrowRight size={15} />
        </Link>
      ) : <span />}
    </nav>
  );
}

export function Records({
  title, total, columns, rows, empty, footer,
}: {
  title: string; total: number; columns: readonly string[];
  rows: { id: string; cells: ReactNode[] }[]; empty: string; footer?: ReactNode;
}) {
  return (
    <section className={styles.panel} aria-label={title}>
      <div className={styles.panelHeader}>
        <h2>{title}</h2><span className={styles.resultCount}>{number.format(total)} {total === 1 ? "registro" : "registros"}</span>
      </div>
      {rows.length ? (
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-label={title} role="table">
            <thead role="rowgroup"><tr role="row">{columns.map((col) => (
              <th key={col} scope="col" role="columnheader">{col}</th>
            ))}</tr></thead>
            <tbody role="rowgroup">{rows.map(({ id, cells }) => (
              <tr key={id} role="row">{cells.map((cell, i) => (
                <td key={columns[i]} role="cell">
                  {i > 0 && <span aria-hidden="true" className={styles.cellLabel}>{columns[i]}</span>}
                  <div>{cell}</div>
                </td>
              ))}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : <Empty title={empty} detail={total ? "Volte à página anterior para ver os resultados." : undefined} />}
      {footer}
    </section>
  );
}
