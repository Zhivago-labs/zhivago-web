import { ErrorState } from "@/components/ErrorState";
import Link from "next/link";
import type { Listing } from "@zhivago/shared";
import { ListingCard } from "@/components/ListingCard";
import { ArrowRight } from "@/components/icons";
import shared from "./shared.module.css";
import styles from "./FeaturedListingsSection.module.css";

/** Destaques reais da API numa grade parada: sem passagem automática, tudo visível de uma vez. */
export function FeaturedListingsSection({ listings, loadError = false }: { listings: Listing[]; loadError?: boolean }) {
  const hasListings = !loadError && listings.length > 0;
  return (
    <section className={styles.section} id="destaques" aria-labelledby="featured-title">
      <div className={shared.wrap}>
        <div className={styles.head}>
          <h2 id="featured-title" className={shared.sectionTitle}>
            Imóveis em destaque
          </h2>
          {hasListings && (
            <Link href="/imoveis" className={shared.textLink}>
              Ver todos os imóveis
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          )}
        </div>

        {loadError ? (
          <ErrorState message="Não conseguimos buscar os imóveis agora. Tente novamente em instantes." />
        ) : hasListings ? (
          <ul className={styles.grid}>
            {listings.map((listing) => (
              <li key={listing.id}>
                <ListingCard listing={listing} explore />
              </li>
            ))}
          </ul>
        ) : (
          <div className={styles.empty}>
            <p>Ainda não há imóveis publicados por aqui. Que tal ser o primeiro a anunciar?</p>
            <Link href="/anuncios/novo" className={shared.btnOutline}>
              Anunciar imóvel
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
