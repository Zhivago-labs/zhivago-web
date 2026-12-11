import type { Metadata } from "next";
import { PublicInterestFormView } from "@/components/interest-forms/PublicInterestFormView";

// Link pessoal do cliente: fora de buscadores e sem guardar o endereço como referência.
export const metadata: Metadata = {
  title: "Ficha de interesse",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * Ficha de interesse (link enviado pela imobiliária). Carregada pelo navegador do cliente — o limite
 * de envios do servidor vale por pessoa, não pelo servidor do site.
 */
export default async function InterestFormPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PublicInterestFormView token={token} />;
}
