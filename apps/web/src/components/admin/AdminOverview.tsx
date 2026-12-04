import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2, CheckCircle2, Clock, FileClock, House, Users } from "@/components/icons";
import { getAdminAgencies, getAdminLogs, getAdminOrganizations, getAdminStats } from "@/lib/admin-api";
import { ActivityChart, reportMonths } from "./AdminCharts";
import { dateTime, Empty, number } from "./AdminUI";
import { adminHref } from "./admin-navigation";
import { auditAction } from "./audit-labels";
import styles from "@/app/admin/page.module.css";

export async function AdminOverview({ token }: { token: string }) {
  const [stats, agencies, organizations, audit] = await Promise.all([
    getAdminStats(token),
    getAdminAgencies(token, "false", 1).catch(() => null),
    getAdminOrganizations(token, "false", 1).catch(() => null),
    getAdminLogs(token, 1).catch(() => null),
  ]);
  const reviewHref = adminHref("moderation", { status: "PENDING", sort: "oldest" });
  const pending = stats.listingsStatus.pending;
  const metrics = [
    { label: "Usuários cadastrados", value: stats.totalUsers, icon: Users, href: adminHref("users"), tone: "accent" },
    { label: "Anúncios cadastrados", value: stats.totalListings, icon: House, href: adminHref("moderation", { status: "ALL" }), tone: "blue" },
    { label: "Anúncios pendentes", value: pending, icon: Clock, href: reviewHref, tone: "warning" },
    { label: "Anúncios aprovados", value: stats.listingsStatus.approved, icon: CheckCircle2, href: adminHref("moderation", { status: "APPROVED" }), tone: "positive" },
  ];
  const queues = [
    { label: "Anúncios para revisar", icon: House, total: pending, href: reviewHref, tone: "accent" },
    { label: "Corretores para verificar", icon: Users, total: agencies?.total, href: adminHref("agencies"), tone: "blue" },
    { label: "Organizações para verificar", icon: Building2, total: organizations?.total, href: adminHref("agencies", { type: "organizations" }), tone: "positive" },
  ];
  const bookings = reportMonths().map((month) => ({ ...month, value: stats.bookingsByMonth[month.key] ?? 0 }));

  return (
    <div className={styles.stack}>
      <section className={styles.hero} aria-labelledby="admin-priority">
        <div className={styles.heroCopy}>
          <span className={styles.heroLabel}><Clock size={15} /> Fila de moderação</span>
          <h2 id="admin-priority">
            {pending === 0 ? "Nenhum anúncio na fila" : pending === 1 ? "1 anúncio aguarda revisão" : `${number.format(pending)} anúncios aguardam revisão`}
          </h2>
          <p>Confira as fotos, os dados e as condições antes de aprovar uma publicação.</p>
          <Link href={reviewHref} className={styles.heroButton}>Abrir fila de revisão <ArrowRight size={17} /></Link>
        </div>
        <div className={styles.heroArt} aria-hidden="true">
          <div className={styles.heroOrbit} />
          <div className={styles.heroTile}><House size={47} weight="duotone" /></div>
          <div className={styles.heroCheck}><CheckCircle2 size={27} weight="fill" /></div>
        </div>
      </section>
      <div className={styles.metrics}>
        {metrics.map(({ label, value, icon: Icon, href, tone }) => (
          <Link key={label} className={styles.metric} href={href}>
            <div className={styles.metricTop}><span className={styles.tileIcon} data-tone={tone}><Icon size={20} /></span><ArrowUpRight size={16} /></div>
            <strong>{number.format(value)}</strong><span>{label}</span>
          </Link>
        ))}
      </div>
      <div className={styles.overviewGrid}>
        <ActivityChart title="Atividade de reservas" description="Reservas criadas por mês"
          data={bookings} legend={<span><i className={styles.legendDot} /> Reservas criadas</span>} />
        <section className={styles.panel} aria-labelledby="admin-queues">
          <div className={styles.panelHeader}>
            <div><h2 id="admin-queues">Pendências da operação</h2><p>Abra uma fila para tratar os registros.</p></div>
          </div>
          <div className={styles.queue}>
            {queues.map(({ label, icon: Icon, total, href, tone }) => (
              <Link href={href} key={label}>
                <span className={styles.tileIcon} data-tone={tone}><Icon size={19} /></span>
                <span className={styles.queueCopy}><strong>{label}</strong>
                  <small>{total === undefined ? "Contagem indisponível" : total === 0 ? "Em dia" : `${number.format(total)} ${total === 1 ? "pendente" : "pendentes"}`}</small>
                </span>
                <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        </section>
      </div>
      <section className={styles.panel} aria-labelledby="recent-admin-activity">
        <div className={styles.panelHeader}>
          <h2 id="recent-admin-activity">Atividade recente</h2>
          <Link href={adminHref("logs")} className={styles.textLink}>Ver auditoria <ArrowRight size={15} /></Link>
        </div>
        {audit?.logs.length ? (
          <ol className={styles.activity}>
            {audit.logs.slice(0, 5).map((log) => (
              <li key={log.id}>
                <span className={styles.tileIcon}><FileClock size={18} /></span>
                <div><strong>{auditAction(log.action)}</strong><small>{log.admin.name}</small></div>
                <time dateTime={log.createdAt}>{dateTime.format(new Date(log.createdAt))}</time>
              </li>
            ))}
          </ol>
        ) : <Empty title={audit ? "Nenhuma ação registrada" : "Histórico temporariamente indisponível"} />}
      </section>
    </div>
  );
}
