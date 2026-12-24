import { getPublicApiUrl } from "@/lib/public-api";
import { CAMPAIGN_PARAM } from "@/lib/showcase-api";

const campaignKey = (organizationId: string) => `zv:campanha:${organizationId}`;

/** Campanha do link que trouxe a pessoa: vale nesta aba, mesmo depois de usar os filtros. */
export function currentCampaign(organizationId: string): string | null {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get(CAMPAIGN_PARAM);
    if (fromUrl && /^[a-z0-9-]{1,40}$/.test(fromUrl)) sessionStorage.setItem(campaignKey(organizationId), fromUrl);
    return sessionStorage.getItem(campaignKey(organizationId));
  } catch {
    return null;
  }
}

/**
 * Contadores agregados da vitrine (visualização e clique no WhatsApp). Sem corpo, sem cabeçalho
 * extra (não dispara preflight), `keepalive` para sobreviver à troca de página. Falha em silêncio:
 * métrica nunca atrapalha o contato. Visualização conta uma vez por aba, por empresa e por dia.
 */
export function trackShowcase(organizationId: string, event: "visualizacao" | "whatsapp") {
  try {
    const campaign = currentCampaign(organizationId);
    if (event === "visualizacao") {
      const key = `zv:vitrine:${organizationId}:${new Date().toISOString().slice(0, 10)}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    }
    const query = campaign ? `?${CAMPAIGN_PARAM}=${campaign}` : "";
    void fetch(`${getPublicApiUrl()}/public/showcases/${organizationId}/events/${event}${query}`, { method: "POST", keepalive: true, mode: "cors" }).catch(() => {});
  } catch {
    /* sem armazenamento ou rede: ignora */
  }
}
