import Link from "next/link";
import { Group, Phone, Sparks, UserXmark } from "@/components/icons";
import styles from "./Contacts.module.css";

export type ContactsTab = "people" | "opportunities" | "unassigned" | "external";

/**
 * Cabeçalho comum de Contatos: título, ação principal e as abas — Pessoas, Oportunidades, Sem
 * responsável (a antiga página "Fila") e Fora do site (quem chegou sem conta/imóvel). Contagens
 * chegam prontas do servidor; a de "Fora do site" só aparece quando já foi carregada.
 */
export function ContactsTabs({
  active,
  counts,
  showUnassigned,
  actions,
  hrefFor,
}: {
  active: ContactsTab;
  counts: { people?: number; opportunities?: number; unassigned?: number; external?: number };
  showUnassigned: boolean;
  actions?: React.ReactNode;
  /** Link de cada aba (Pessoas/Oportunidades preservam busca e filtros válidos). */
  hrefFor: (tab: ContactsTab) => string;
}) {
  const tabs: { key: ContactsTab; label: string; icon: typeof Group; count?: number }[] = [
    { key: "people", label: "Pessoas", icon: Group, count: counts.people },
    { key: "opportunities", label: "Oportunidades", icon: Sparks, count: counts.opportunities },
    ...(showUnassigned ? [{ key: "unassigned" as const, label: "Sem responsável", icon: UserXmark, count: counts.unassigned }] : []),
    { key: "external", label: "Fora do site", icon: Phone, count: counts.external },
  ];
  return (
    <>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>CRM</span>
          <h1>Contatos</h1>
          <p>Quem procurou a imobiliária, o que cada pessoa quer e quem está atendendo.</p>
        </div>
        {actions && <div className={styles.headerActions}>{actions}</div>}
      </header>
      <nav className={styles.tableSwitch} aria-label="Contatos">
        {tabs.map(({ key, label, icon: Icon, count }) => (
          <Link
            key={key}
            href={hrefFor(key)}
            scroll={false}
            aria-current={active === key ? "page" : undefined}
            data-alert={key === "unassigned" && (count ?? 0) > 0 ? "" : undefined}
          >
            <Icon width={16} height={16} aria-hidden="true" />
            {label}
            {count !== undefined && <span className={styles.switchCount}>{count}</span>}
          </Link>
        ))}
      </nav>
    </>
  );
}
