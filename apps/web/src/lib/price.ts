import type { Listing } from "@zhivago/shared";
import { modalityOf } from "./contract";

/**
 * Formatação de preço e custos dos anúncios: um lugar só para catálogo, vitrine e ficha. A unidade
 * vem do contrato com a API (`priceUnit` da modalidade): venda é valor total, aluguel é por mês e
 * temporada é por noite.
 */

/** Valor em reais, sem centavos (como os preços e custos de anúncio aparecem no site). */
export function brl(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

/** Unidade do preço: "mês", "noite" ou null quando o valor é total (venda). */
export function priceUnit(operationType: string | null | undefined): string | null {
  const unit = modalityOf(operationType)?.priceUnit;
  return unit && unit !== "total" ? unit : null;
}

/** Sufixo do preço em texto corrido: " / mês", " / noite" ou nada. */
export function priceUnitSuffix(operationType: string | null | undefined): string {
  const unit = priceUnit(operationType);
  return unit ? ` / ${unit}` : "";
}

/** Preço com a unidade da modalidade, ex.: "R$ 2.300 / mês". */
export function formatPrice(listing: Pick<Listing, "price" | "operationType">): string {
  return brl(listing.price) + priceUnitSuffix(listing.operationType);
}

export const IPTU_ESTIMATE_LABEL = "estimativa mensal";

/**
 * IPTU por mês: o mensal informado ou, quando só existe o anual, o anual ÷ 12 marcado como
 * estimativa (para o site mostrar "estimativa mensal" em vez de omitir a despesa).
 */
export function monthlyIptu(listing: Pick<Listing, "iptuMonthly" | "iptuAnnual">): { value: number; estimated: boolean } | null {
  if (listing.iptuMonthly != null) return { value: listing.iptuMonthly, estimated: false };
  if (listing.iptuAnnual != null) return { value: listing.iptuAnnual / 12, estimated: true };
  return null;
}

/**
 * Aluguel mensal somado às despesas conhecidas (condomínio e IPTU). `null` quando não é aluguel
 * mensal ou quando nenhuma despesa foi informada — aí o preço do anúncio já diz tudo.
 */
export function monthlyRentTotal(
  listing: Pick<Listing, "price" | "operationType" | "condoFee" | "iptuMonthly" | "iptuAnnual">,
): { value: number; includes: string } | null {
  if (listing.operationType !== "MONTHLY_RENT") return null;
  const iptu = monthlyIptu(listing);
  const iptuValue = iptu && iptu.value > 0 ? iptu.value : 0;
  const condo = listing.condoFee ?? 0;
  if (!condo && !iptuValue) return null;
  const includes = [condo && "condomínio", iptuValue && (iptu!.estimated ? `IPTU (${IPTU_ESTIMATE_LABEL})` : "IPTU")].filter(Boolean).join(" e ");
  return { value: listing.price + condo + iptuValue, includes };
}
