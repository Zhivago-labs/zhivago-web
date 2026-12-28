"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, ArrowLeft } from "@/components/icons";
import { LoadingState } from "@/components/feedback/LoadingState";
import { PageState } from "@/components/feedback/PageState";
import { ErrorState } from "@/components/ErrorState";
import { useFavorites } from "@/components/favorites/FavoritesContext";
import { ImportFavorites } from "@/components/favorites/ImportFavorites";
import { fetchCatalogByIds } from "@/lib/catalog";
import { ListingCard } from "@/components/ListingCard";
import type { Listing } from "@zhivago/shared";
import styles from "./page.module.css";

export default function FavoritesPage() {
  const { favorites, ready, failed, reload } = useFavorites();
  // Sem favoritos salvos não há o que consultar: mostra o vazio com orientação,
  // sem depender da API (antes uma API fora do ar virava "favoritos não carregaram").
  const hasFavorites = favorites.length > 0;
  const favoritesKey = favorites.join(",");
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!ready || !hasFavorites) return;
    const controller = new AbortController();
    // Só os favoritos, por id (antes baixava o catálogo inteiro para filtrar aqui).
    fetchCatalogByIds(favoritesKey.split(","), controller.signal)
      .then((data: Listing[]) => {
        setListings(data);
        setLoading(false);
      })
      .catch(() => { if (!controller.signal.aborted) { setLoadError(true); setLoading(false); } });
    return () => controller.abort();
  }, [attempt, ready, hasFavorites, favoritesKey]);

  const isLoading = (!ready && !failed) || (hasFavorites && loading);
  const isError = failed || (hasFavorites && loadError);

  const favoriteListings = listings.filter((l) => favorites.includes(l.id));

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <div className={styles.header}>
          <Link href="/imoveis" className={styles.backLink}>
            <ArrowLeft size={18} />
            Voltar aos imóveis
          </Link>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>
              <Heart size={28} weight="fill" className={styles.titleIcon} />
              Meus Favoritos
            </h1>
            {!isLoading && !isError && <span className={styles.countBadge}>
              {favoriteListings.length} {favoriteListings.length === 1 ? "imóvel" : "imóveis"}
            </span>}
          </div>
          <p className={styles.subtitle}>
            Seus imóveis salvos para comparar valores, características e estadias.
          </p>
        </div>

        <ImportFavorites />

        {isLoading ? (
          <LoadingState variant="cards" title="Carregando seus favoritos…" description="Reunindo os imóveis que você salvou." />
        ) : isError ? (
          <ErrorState title="Seus favoritos não carregaram" message="Não conseguimos buscar os imóveis agora. Tente novamente para ver sua lista." onRetry={() => { if (failed) { reload(); return; } setLoadError(false); setLoading(true); setAttempt(value => value + 1); }} />
        ) : favoriteListings.length === 0 ? (
          <PageState kind="favorites" title="Seus próximos favoritos começam aqui" message="Toque no coração de um anúncio para salvá-lo e comparar os imóveis depois." href="/imoveis" />
        ) : (
          <div className={styles.grid}>
            {favoriteListings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
