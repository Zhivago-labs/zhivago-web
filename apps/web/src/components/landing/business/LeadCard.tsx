import Image from "next/image";
import { DEMO_LISTINGS, SLA_LABEL, type DemoLead } from "./demo-data";
import styles from "./LeadCard.module.css";

export function LeadCard({ lead, highlight = false, eager = false }: { lead: DemoLead; highlight?: boolean; eager?: boolean }) {
  const listing = DEMO_LISTINGS[lead.listing];
  return (
    <div className={styles.card} data-highlight={highlight}>
      <Image src={listing.image} placeholder="blur" alt="" width={240} height={135} sizes="240px" loading={eager ? "eager" : "lazy"} />
      <strong>{lead.name}</strong>
      <span>{listing.name}</span>
      <small data-sla={lead.sla}>{SLA_LABEL[lead.sla]}</small>
    </div>
  );
}
