/** Favoritos de quem navega sem login: ficam só neste navegador, na mesma chave de sempre. */
const STORAGE_KEY = "zhivago_favorites";
const handledKey = (userId: string) => `zhivago_favorites_import:${userId}`;

export function readBrowserFavorites(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === "string") : [];
  } catch { return []; }
}
export function writeBrowserFavorites(ids: string[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch { /* sem armazenamento */ }
}

/** A oferta de trazer a lista é respondida uma vez por conta neste navegador. */
export function importIsHandled(userId: string) {
  try { return localStorage.getItem(handledKey(userId)) !== null; } catch { return true; }
}
export function markImportHandled(userId: string) {
  try { localStorage.setItem(handledKey(userId), "1"); } catch { /* volta a perguntar na próxima visita */ }
}

/** O que oferecer: salvos no navegador que a conta ainda não tem. Sem a lista da conta, nada. */
export function pendingImport(browser: string[], account: string[] | null, handled: boolean): string[] {
  if (!account || handled) return [];
  return [...new Set(browser)].filter((id) => !account.includes(id));
}
