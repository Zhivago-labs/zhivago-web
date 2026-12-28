import Link from "next/link";
import type { Metadata } from "next";
import { requireAuth } from "@/lib/session";
import { getMyStats, getMyListings, getReceivedBookings } from "@/lib/listings-api";
import { getMyOrganization } from "@/lib/organizations-api";
import { DashboardClientView } from "@/components/dashboard/DashboardClientView";
import { PersonalActivity } from "@/components/dashboard/PersonalActivity";
import profileStyles from "@/components/profile/Profile.module.css";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Meu Dashboard | Zhivago" };

type Props = { searchParams: Promise<{ page?: string; q?: string; tab?: string; openChat?: string; aviso?: string }> };

export default async function DashboardPage({ searchParams }: Props) {
  const { token, user } = await requireAuth("/dashboard");

  if (user.role === "ADMIN") {
    return (
      <main className={styles.main}>
        <p className={styles.restricted}>
          Administradores não têm dashboard de anunciante — use o Painel Admin.
        </p>
      </main>
    );
  }

  const { page: pageParam, q, aviso } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const search = q ?? "";

  // Painel pessoal: só o que é da pessoa. A imobiliária tem a própria Visão geral, no CRM.
  const [stats, listings, receivedBookings, membership] = await Promise.all([
    getMyStats(token, "personal"),
    getMyListings(token, "personal"),
    getReceivedBookings(token, page, search),
    getMyOrganization(token),
  ]);

  const isAgency = user.accountType === "AGENCY" && !membership;
  const notice = aviso === "sem-vinculo" && !membership && (
    <div className={`${profileStyles.notice} ${profileStyles.pageNotice}`} role="status">
      <strong>Você está no seu perfil pessoal</strong>
      <p>Sua conta não tem vínculo ativo com uma imobiliária, por isso a área de trabalho dela não está mais disponível. Suas conversas, reservas, propostas e anúncios pessoais continuam aqui. <Link href="/equipe">Ver convites de equipe</Link></p>
    </div>
  );
  // Quem ainda não anunciou nada está procurando imóvel: painel de anfitrião zerado não ajuda.
  if (!isAgency && listings.length === 0 && receivedBookings.total === 0 && !search) {
    return <main className={styles.main}>{notice}<PersonalActivity name={user.name} /></main>;
  }

  return (
    <main className={styles.main}>
      {notice}
      <DashboardClientView
        user={user}
        isAgency={isAgency}
        showTeamLink={isAgency}
        showPipelineLink={false}
        canApproveOrgListings={false}
        stats={stats}
        listings={listings}
        receivedBookings={receivedBookings}
        search={search}
        page={page}
      />
    </main>
  );
}
