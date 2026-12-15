import { getPublicApiUrl } from "@/lib/public-api";

/**
 * Contadores agregados da vitrine (visualização e clique no WhatsApp). Sem corpo, sem cabeçalho
 * extra (não dispara preflight), `keepalive` para sobreviver à troca de página. Falha em silêncio:
 * métrica nunca atrapalha o contato. Visualização conta uma vez por aba, por empresa e por dia.
 */
export function trackShowcase(organizationId: string, event: "visualizacao" | "whatsapp") {
  try {
    if (event === "visualizacao") {
      const key = `zv:vitrine:${organizationId}:${new Date().toISOString().slice(0, 10)}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    }
    void fetch(`${getPublicApiUrl()}/public/showcases/${organizationId}/events/${event}`, { method: "POST", keepalive: true, mode: "cors" }).catch(() => {});
  } catch {
    /* sem armazenamento ou rede: ignora */
  }
}
