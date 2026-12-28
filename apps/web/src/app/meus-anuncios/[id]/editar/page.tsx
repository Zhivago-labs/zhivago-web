import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "@/components/icons";
import { requireAuth } from "@/lib/session";
import { getListing } from "@/lib/api";
import { NewListingForm } from "@/components/listings/NewListingForm";
import styles from "@/app/(workspace)/anuncios/novo/page.module.css";

export const metadata: Metadata = { title: "Editar anúncio" };

export default async function EditPersonalListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, token } = await requireAuth(`/meus-anuncios/${id}/editar`);
  const listing = await getListing(id, token);
  if (!listing) notFound();
  // Imóvel da imobiliária se edita na área dela, que confere o papel.
  if (listing.organizationId) redirect(`/anuncios/${id}/editar`);
  if (listing.owner?.id !== user.id) notFound();
  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Link href="/meus-anuncios" className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Voltar aos meus anúncios</span>
        </Link>
        <div>
          <h1 className={styles.title}>Editar anúncio</h1>
          <p className={styles.subtitle}>{listing.name}</p>
        </div>
      </header>
      <NewListingForm userId={user.id} userName={user.name} myOrg={null} buildings={[]} listing={listing} returnTo="/meus-anuncios" />
    </main>
  );
}
