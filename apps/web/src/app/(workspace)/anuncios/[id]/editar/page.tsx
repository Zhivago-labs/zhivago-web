import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "@/components/icons";
import { getAuthenticatedWorkspace } from "@/lib/workspace";
import { getListing } from "@/lib/api";
import { getOrganizationBuildings } from "@/lib/organizations-api";
import { NewListingForm } from "@/components/listings/NewListingForm";
import styles from "../../novo/page.module.css";

export const metadata: Metadata = { title: "Editar anúncio | Zhivago" };

type Params = { params: Promise<{ id: string }> };

export default async function EditListingPage({ params }: Params) {
  const { id } = await params;
  const { user, token, membership: myOrg } = await getAuthenticatedWorkspace(`/anuncios/${id}/editar`);

  const listing = await getListing(id, token);
  if (!listing) notFound();
  // Imóvel próprio, mesmo de quem faz parte de uma equipe, se edita no perfil pessoal.
  if (!listing.organizationId && listing.owner?.id === user.id) redirect(`/meus-anuncios/${id}/editar`);

  // Mesma regra de `canManageOrgListing` no backend: OWNER/ADMIN de qualquer imóvel da própria
  // organização, ou o BROKER responsável por este imóvel específico.
  const isOrgManager = !!myOrg && listing.organizationId === myOrg.organization.id && (myOrg.role === "OWNER" || myOrg.role === "ADMIN");
  const isAssignedBroker = !!myOrg && listing.organizationId === myOrg.organization.id && listing.agentId === user.id;
  if (!isOrgManager && !isAssignedBroker) notFound();

  const buildings = await getOrganizationBuildings(token);
  // Volta para a lista de onde a pessoa gerencia os anúncios.
  const back = { href: "/empresa/imoveis", label: "Voltar aos imóveis da imobiliária" };

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Link href={back.href} className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{back.label}</span>
        </Link>
        <div>
          <h1 className={styles.title}>Editar anúncio</h1>
          <p className={styles.subtitle}>{listing.name}</p>
        </div>
      </header>

      <NewListingForm
        userId={user.id}
        userName={user.name}
        myOrg={myOrg}
        buildings={buildings.map((b) => ({ id: b.id, name: b.name, address: b.address }))}
        listing={listing}
        returnTo={back.href}
      />
    </main>
  );
}
