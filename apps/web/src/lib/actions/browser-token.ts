"use server";

import { getBrowserToken } from "@/lib/session";

/**
 * Renova a chave curta do navegador a partir da sessão (cookie protegido, que nunca vai para a
 * página). Chamada sozinha pelo `authFetch` quando a chave está para vencer.
 */
export async function refreshBrowserTokenAction(): Promise<string | null> {
  return getBrowserToken();
}
