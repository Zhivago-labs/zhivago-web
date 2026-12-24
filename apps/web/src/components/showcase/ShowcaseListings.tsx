import type { Listing } from "@zhivago/shared";
import { ListingCard } from "@/components/ListingCard";
import type { ListingLayout } from "@/lib/showcase-api";
import { Rail } from "./Rail";
import styles from "./ShowcaseListings.module.css";

/** Imóveis em grade, lista ou carrossel. Usado nos destaques, no catálogo da vitrine e na prévia do editor. */
export function ShowcaseListings({ listings, layout, label, priorityCount = 0, isAdmin, returnTo }: {
  listings: Listing[];
  layout: ListingLayout;
  label: string;
  priorityCount?: number;
  isAdmin?: boolean;
  returnTo?: (listing: Listing) => string | undefined;
}) {
  const cards = listings.map((listing, index) => (
    <ListingCard key={listing.id} listing={listing} horizontal={layout === "list"} isAdmin={isAdmin} priority={index < priorityCount} returnTo={returnTo?.(listing)} />
  ));
  if (layout === "carousel") return <Rail label={label}>{cards}</Rail>;
  return <div className={layout === "list" ? styles.list : styles.grid}>{cards}</div>;
}
