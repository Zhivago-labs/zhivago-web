import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import type { CitySummary } from "./home-data";
import shared from "./shared.module.css";
import styles from "./LocationsSection.module.css";

/** Cidades com imóveis publicados. Só renderiza com 2+ cidades — uma lista de uma só não ajuda. */
export function LocationsSection({ cities }: { cities: CitySummary[] }) {
  if (cities.length < 2) return null;

  return (
    <section className={styles.section} aria-labelledby="locations-title">
      <div className={`${shared.wrap} ${styles.inner}`}>
        <h2 id="locations-title" className={shared.sectionTitle}>
          Explore por cidade
        </h2>
        <ul className={styles.list}>
          {cities.slice(0, 8).map((city) => (
            <li key={city.label}>
              <Link href={`/imoveis?q=${encodeURIComponent(city.query)}`} className={styles.city}>
                <span className={styles.name}>{city.label}</span>
                <span className={styles.count}>
                  {city.count} {city.count === 1 ? "imóvel" : "imóveis"}
                </span>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
