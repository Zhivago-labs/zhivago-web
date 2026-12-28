"use client";

import { useState } from "react";
import { useFavorites } from "./FavoritesContext";
import styles from "./Favorites.module.css";

/** Oferece trazer para a conta os imóveis salvos neste navegador antes do login. */
export function ImportFavorites() {
  const { importable, importFromBrowser, dismissImport } = useFavorites();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imported, setImported] = useState<number | null>(null);

  if (imported !== null) return <p className={styles.offer} role="status">
    {imported === 0 ? "Esses anúncios não estão mais disponíveis e não foram adicionados." : `${imported} ${imported === 1 ? "imóvel adicionado" : "imóveis adicionados"} à sua conta.`}
  </p>;
  if (!importable.length) return null;

  const count = importable.length;
  return (
    <section className={styles.offer} aria-label="Favoritos salvos neste navegador">
      <div>
        <strong>{count === 1 ? "Há 1 imóvel salvo neste navegador" : `Há ${count} imóveis salvos neste navegador`}</strong>
        <p>{count === 1 ? "Ele foi salvo" : "Eles foram salvos"} sem login. Se foi você, adicione à sua conta para ver em qualquer aparelho. Se outra pessoa usa este computador, não precisa fazer nada.</p>
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div>
      <div className={styles.actions}>
        <button type="button" disabled={pending} onClick={async () => {
          setPending(true); setError(null);
          const result = await importFromBrowser();
          if ("error" in result) setError(result.error); else setImported(result.imported);
          setPending(false);
        }}>{pending ? "Adicionando…" : "Adicionar à minha conta"}</button>
        <button type="button" disabled={pending} onClick={dismissImport}>Deixar como está</button>
      </div>
    </section>
  );
}
