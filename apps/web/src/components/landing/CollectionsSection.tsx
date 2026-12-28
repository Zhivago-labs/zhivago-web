import Link from "next/link";
import { ListingThumbnail } from "@/components/listing/ListingThumbnail";
import type { HomeCollection } from "@/lib/home-collections";
import shared from "./shared.module.css";
import styles from "./CollectionsSection.module.css";

/** Atalhos por intenção: cada um é uma busca real do /imoveis e só aparece se tiver imóveis. */
export function CollectionsSection({ collections }: { collections: HomeCollection[] }) {
  if (collections.length < 2) return null;
  return (
    <section className={styles.section} aria-labelledby="collections-title">
      <div className={shared.wrap}>
        <h2 id="collections-title" className={shared.sectionTitle}>Procure pelo jeito de viver</h2>
        <ul className={styles.list} data-count={collections.length}>
          {collections.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={styles.item}>
                <ListingThumbnail url={item.image.url} blur={item.image.blur} alt="" className={styles.image} />
                <span className={styles.title}>{item.title}</span>
                <span className={styles.count}>{item.count} {item.count === 1 ? "imóvel" : "imóveis"}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
