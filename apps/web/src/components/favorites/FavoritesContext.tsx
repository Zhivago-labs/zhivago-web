"use client";

import { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import { authFetch } from "@/lib/browser-token";
import { getPublicApiUrl } from "@/lib/public-api";
import { importIsHandled, markImportHandled, pendingImport, readBrowserFavorites, writeBrowserFavorites } from "@/lib/favorites";
import styles from "./Favorites.module.css";

interface FavoritesContextType {
  favorites: string[];
  /** true depois de a lista carregar (antes disso `favorites` ainda é []). */
  ready: boolean;
  /** A lista da conta não carregou; `reload` tenta de novo. */
  failed: boolean;
  reload: () => void;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  /** Salvos neste navegador sem login e ainda fora desta conta. Só entram se a pessoa pedir. */
  importable: string[];
  importFromBrowser: () => Promise<{ imported: number } | { error: string }>;
  /** Não oferecer de novo a esta conta; a lista do navegador continua guardada. */
  dismissImport: () => void;
}

const FavoritesContext = createContext<FavoritesContextType | null>(null);
const NONE: string[] = [];

/**
 * Favoritos: com login, pertencem à conta (servidor) e valem em qualquer aparelho; sem login, ficam
 * neste navegador. As duas listas nunca se misturam sozinhas, porque o navegador pode ser compartilhado.
 */
export function FavoritesProvider({ token, userId, children }: { token: string | null; userId: string | null; children: React.ReactNode }) {
  // Cada lista guarda de quem é: ao trocar de conta, a anterior deixa de valer na hora.
  const [account, setAccount] = useState<{ userId: string; ids: string[] } | null>(null);
  const [browser, setBrowser] = useState<string[] | null>(null);
  const [handled, setHandled] = useState<{ userId: string; value: boolean } | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const call = useCallback((path: string, init: RequestInit = {}) =>
    authFetch(`${getPublicApiUrl()}/users/me/favorites${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } }), [token]);

  useEffect(() => {
    queueMicrotask(() => {
      setBrowser(readBrowserFavorites());
      if (userId) setHandled({ userId, value: importIsHandled(userId) });
    });
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    call("", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const { ids } = await res.json() as { ids: string[] };
        if (active) { setAccount({ userId, ids }); setFailedFor(null); }
      })
      .catch(() => { if (active) setFailedFor(userId); });
    return () => { active = false; };
  }, [userId, call, attempt]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const own = account && account.userId === userId ? account.ids : null;
  const favorites = (userId ? own : browser) ?? NONE;
  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites]);

  const toggleFavorite = useCallback((id: string) => {
    if (!userId) {
      const list = readBrowserFavorites();
      const next = list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
      writeBrowserFavorites(next);
      setBrowser(next);
      return;
    }
    if (!own) { setNotice("Seus favoritos ainda não carregaram. Tente novamente em instantes."); return; }
    const saved = own.includes(id);
    const apply = (save: boolean) => setAccount((current) => current?.userId !== userId ? current
      : { userId, ids: save ? [...current.ids.filter((item) => item !== id), id] : current.ids.filter((item) => item !== id) });
    apply(!saved);
    call(`/${encodeURIComponent(id)}`, { method: saved ? "DELETE" : "PUT" })
      .then((res) => { if (!res.ok) throw new Error(); })
      .catch(() => { apply(saved); setNotice(saved ? "Não foi possível remover dos favoritos. Tente novamente." : "Não foi possível salvar nos favoritos. Tente novamente."); });
  }, [userId, own, call]);

  const importable = useMemo(() => pendingImport(browser ?? NONE, own, !handled || handled.userId !== userId || handled.value), [browser, own, handled, userId]);

  const dismissImport = useCallback(() => {
    if (!userId) return;
    markImportHandled(userId);
    setHandled({ userId, value: true });
  }, [userId]);

  const importFromBrowser = useCallback(async () => {
    const failure = { error: "Não foi possível adicionar os imóveis agora. Nada foi perdido: tente novamente." };
    if (!userId) return failure;
    try {
      const res = await call("/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: importable.slice(0, 200) }) });
      if (!res.ok) return failure;
      const data = await res.json() as { imported: number; ids: string[] };
      setAccount({ userId, ids: data.ids });
      if (importable.length <= 200) dismissImport();
      return { imported: data.imported };
    } catch {
      return failure;
    }
  }, [userId, call, importable, dismissImport]);

  const reload = useCallback(() => { setFailedFor(null); setAttempt((value) => value + 1); }, []);

  return (
    <FavoritesContext.Provider value={{
      favorites, isFavorite, toggleFavorite, importable, importFromBrowser, dismissImport, reload,
      ready: userId ? own !== null : browser !== null,
      failed: !!userId && !own && failedFor === userId,
    }}>
      {children}
      {notice && <p className={styles.toast} role="alert">{notice}</p>}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error("useFavorites deve ser utilizado dentro de um FavoritesProvider");
  }
  return context;
}
