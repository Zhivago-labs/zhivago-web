import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, Bell, ChevronRight, ShieldCheck } from "@/components/icons";
import { adminHref, adminViews, initials, type AdminView } from "./admin-navigation";
import styles from "@/app/admin/page.module.css";

const navigation: { label: string; views: AdminView[] }[] = [
  { label: "Operação", views: ["stats", "moderation", "messages", "bookings", "offers", "reviews"] },
  { label: "Contas", views: ["users", "agencies"] },
  { label: "Gestão", views: ["revenue", "communications", "logs"] },
];

export function AdminShell({ view, name, badges = {}, children }: {
  view: AdminView; name: string; badges?: Partial<Record<AdminView, number | null>>; children: ReactNode;
}) {
  const { label, description } = adminViews[view];
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#admin-content">Ir para o conteúdo</a>
      <aside className={styles.sidebar}>
        <Link href="/admin" className={styles.brand} aria-label="Zhivago Administração">
          <span className={styles.brandMark}><ShieldCheck size={24} weight="bold" /></span>
          <span className={styles.brandText}>Zhivago <small>Administração</small></span>
        </Link>
        <nav className={styles.navigation} aria-label="Administração">
          {navigation.map((group) => (
            <div key={group.label} className={styles.navGroup}>
              <p className={styles.navLabel}>{group.label}</p>
              {group.views.map((key) => {
                const { icon: Icon, label } = adminViews[key];
                return (
                  <Link
                    key={key}
                    href={adminHref(key)}
                    aria-current={view === key ? "page" : undefined}
                    className={styles.navItem}
                  >
                    <Icon size={19} weight={view === key ? "bold" : "regular"} />
                    {label}
                    {badges[key] === null ? (
                      <span className={styles.navBadge} data-unknown="" title="Não foi possível contar agora — abra para conferir" aria-label="contagem indisponível">?</span>
                    ) : (badges[key] ?? 0) > 0 && (
                      <span className={styles.navBadge} aria-label={`${badges[key]} pendentes`}>{badges[key]}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className={styles.sidebarFooter}>
          <Link href="/imoveis" className={styles.siteLink}>Ver catálogo <ArrowUpRight size={17} /></Link>
        </div>
      </aside>
      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <div className={styles.breadcrumb}>
            <span>Administração</span><ChevronRight size={13} aria-hidden="true" /><strong>{label}</strong>
          </div>
          <div className={styles.profile}>
            <span className={styles.avatar} aria-hidden="true">{initials(name)}</span>
            <div><strong>{name}</strong><span>Administrador</span></div>
          </div>
        </header>
        <main id="admin-content" tabIndex={-1} className={styles.content}>
          <header className={styles.pageHeader}>
            <div><h1>{label}</h1><p>{description}</p></div>
            {view === "stats" && (
              <Link href={adminHref("communications")} className={styles.primaryButton}>
                <Bell size={17} /> Novo comunicado
              </Link>
            )}
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
