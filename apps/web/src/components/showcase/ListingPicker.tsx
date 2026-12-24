"use client";

import { useEffect, useState } from "react";
import type { Listing } from "@zhivago/shared";
import { ArrowDown, ArrowUp, Trash2 } from "@/components/icons";
import type { CatalogSearchResult } from "@/lib/catalog";
import { catalogRegion } from "@/lib/catalog-region";
import { getPublicApiUrl } from "@/lib/public-api";
import styles from "./ShowcaseEditor.module.css";

export type ListingNames = Map<string, { name: string; available: boolean }>;

/** Imóveis escolhidos à mão, na ordem: destaques e coleções manuais. */
export function ListingPicker({ organizationId, selected, max, names, onChange, onSeen }: {
  organizationId: string;
  selected: string[];
  max: number;
  names: ListingNames;
  onChange: (ids: string[]) => void;
  /** Guarda o nome de um imóvel recém-escolhido. */
  onSeen: (listing: Listing) => void;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data: CatalogSearchResult | null } | null>(null);
  const key = `${organizationId}:${page}:${attempt}`;
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ imobiliaria: organizationId, pagina: String(page), porPagina: "24", ordem: "newest" });
    async function load() {
      try {
        const response = await fetch(`${getPublicApiUrl()}/catalog/search?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data: CatalogSearchResult = await response.json();
        if (!controller.signal.aborted) setResult({ key, data });
      } catch {
        if (!controller.signal.aborted) setResult({ key, data: null });
      }
    }
    void load();
    return () => controller.abort();
  }, [open, organizationId, page, key]);

  function move(index: number, to: number) {
    const list = [...selected];
    [list[index], list[to]] = [list[to]!, list[index]!];
    onChange(list);
  }

  const current = result?.key === key ? result : null;
  const data = current?.data;
  return <>
    {selected.length > 0 && <ol className={styles.orderList}>
      {selected.map((id, index) => {
        const item = names.get(id);
        const name = item?.name ?? "imóvel";
        return <li key={id}>
          <span className={styles.orderName}>{item?.name ?? "Imóvel removido"}{item && !item.available && <em className={styles.badgeWarn}>indisponível</em>}</span>
          <span className={styles.orderActions}>
            <button type="button" aria-label={`Mover ${name} para cima`} disabled={index === 0} onClick={() => move(index, index - 1)}><ArrowUp size={15} /></button>
            <button type="button" aria-label={`Mover ${name} para baixo`} disabled={index === selected.length - 1} onClick={() => move(index, index + 1)}><ArrowDown size={15} /></button>
            <button type="button" aria-label={`Tirar ${name}`} onClick={() => onChange(selected.filter((x) => x !== id))}><Trash2 size={15} /></button>
          </span>
        </li>;
      })}
    </ol>}
    <details className={styles.picker} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Escolher imóveis ({selected.length}/{max})</summary>
      {open && <>
        {!current && <p role="status">Carregando imóveis…</p>}
        {current && !data && <p role="alert">Falha ao carregar os imóveis. <button type="button" onClick={() => setAttempt(attempt + 1)}>Tentar novamente</button></p>}
        {data && <>
          {!data.listings.length && <p className={styles.hint}>Nenhum imóvel publicado nesta página.</p>}
          <ul className={styles.pickList}>{data.listings.map((listing) => {
            const checked = selected.includes(listing.id);
            return <li key={listing.id}><label className={styles.check}>
              <input type="checkbox" checked={checked} disabled={!checked && selected.length >= max}
                onChange={() => { if (!checked) onSeen(listing); onChange(checked ? selected.filter((x) => x !== listing.id) : [...selected, listing.id]); }} />
              <span>{listing.name} <small>{catalogRegion(listing)}</small></span>
            </label></li>;
          })}</ul>
          {(page > 1 || data.totalPages > 1) && <div className={styles.inline}>
            <button type="button" className={styles.secondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <span aria-live="polite">Página {page} de {data.totalPages}</span>
            <button type="button" className={styles.secondary} disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Próxima</button>
          </div>}
        </>}
      </>}
    </details>
  </>;
}
