import Link from "next/link";
import type { Metadata } from "next";
import { AgenciesView, UsersView, userStatuses } from "@/components/admin/AccountViews";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminInbox } from "@/components/admin/AdminInbox";
import { getAdminStats } from "@/lib/admin-api";
import { BroadcastForm } from "@/components/admin/BroadcastForm";
import { LogsView } from "@/components/admin/LogsView";
import { RevenueView } from "@/components/admin/RevenueView";
import { BookingsView, OffersView, ReviewsView, bookingOptions, offerOptions } from "@/components/admin/MarketplaceViews";
import { ModerationView, listingOptions } from "@/components/admin/ModerationView";
import { adminHref, adminViews, type AdminView } from "@/components/admin/admin-navigation";
import { auditTargets } from "@/components/admin/audit-labels";
import { ShieldCheck } from "@/components/icons";
import { requireAuth } from "@/lib/session";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Administração", robots: { index: false, follow: false } };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function selected(value: string, options: readonly { value: string }[], fallback = "") {
  return options.some((option) => option.value === value) ? value : fallback;
}

function readListingId(value: string) {
  return /^[\w-]{1,100}$/.test(value) ? value : undefined;
}

export default async function AdminPage({ searchParams }: Props) {
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : "";
  };
  const requested = read("view");
  const view = Object.hasOwn(adminViews, requested) ? requested as AdminView : "stats";
  const { token, user } = await requireAuth(adminHref(view, {
    type: read("type"), status: read("status"), verified: read("verified"), q: read("q").slice(0, 120),
    role: read("role"), page: read("page"), sort: read("sort"), listing: read("listing"),
    listingId: read("listingId"), target: read("target"), c: read("c"),
  }));

  if (user.role !== "ADMIN") {
    return (
      <main className={styles.routeStatus}>
        <section className={styles.panel}>
          <span className={styles.tileIcon} data-tone="accent"><ShieldCheck size={23} /></span>
          <h1>Acesso restrito</h1>
          <p>Esta área é reservada a administradores.</p>
          <Link className={styles.primaryButton} href="/imoveis">Voltar ao catálogo</Link>
        </section>
      </main>
    );
  }

  const number = Number(read("page"));
  const page = Number.isSafeInteger(number) && number > 0 && number <= 100_000_000 ? number : 1;
  const status = read("status");
  const search = read("q").trim().slice(0, 120);
  const listingId = readListingId(read("listingId"));
  const verified = read("verified");
  const role = read("role");

  const pages: Record<AdminView, React.ReactNode> = {
    stats: <AdminOverview token={token} />,
    moderation: <ModerationView token={token} status={selected(status, listingOptions, "PENDING")}
      sort={read("sort") === "oldest" ? "oldest" : "newest"} search={search} page={page} listing={readListingId(read("listing"))} />,
    messages: <AdminInbox initialConversationId={/^[\w-]{1,100}$/.test(read("c")) ? read("c") : null} />,
    users: <UsersView token={token} selfId={user.id} status={selected(status, userStatuses)}
      role={role === "ADMIN" || role === "USER" ? role : ""} search={search} page={page} />,
    agencies: <AgenciesView token={token} type={read("type") === "organizations" ? "organizations" : "users"}
      verified={verified === "true" || verified === "ALL" ? verified : "false"} search={search} page={page} />,
    bookings: <BookingsView token={token} status={selected(status, bookingOptions, "ALL")} page={page} listingId={listingId} />,
    offers: <OffersView token={token} status={selected(status, offerOptions, "ALL")} page={page} listingId={listingId} />,
    reviews: <ReviewsView token={token} page={page} listingId={listingId} />,
    revenue: <RevenueView token={token} />,
    communications: <BroadcastForm />,
    logs: <LogsView token={token} page={page} target={selected(read("target"), auditTargets)} />,
  };

  // Contador no menu: denúncias de conversa ainda não analisadas. Falha na consulta = null
  // ("indisponível"), nunca 0 — a equipe não pode achar que a fila está zerada quando não sabe.
  const openReports = await getAdminStats(token).then((s) => s.openReports ?? 0).catch(() => null);

  return <AdminShell view={view} name={user.name} badges={{ messages: openReports }}>{pages[view]}</AdminShell>;
}
