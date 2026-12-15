import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getShowcaseBySlug } from "@/lib/showcase-api";
import { ShowcasePublicPage, showcaseMetadata } from "@/components/showcase/ShowcasePublicPage";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// Endereço curto da vitrine publicada (/i/santa-rosa). O link antigo /imobiliaria/{id} continua valendo.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return showcaseMetadata(await getShowcaseBySlug(slug), `/i/${slug}`);
}

export default async function ShortShowcasePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const view = await getShowcaseBySlug(slug);
  if (!view) notFound();
  return <ShowcasePublicPage view={view} basePath={`/i/${view.slug ?? slug}`} searchParams={await searchParams} />;
}
