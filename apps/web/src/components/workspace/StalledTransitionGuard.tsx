"use client";
import { useEffect, useReducer } from "react";

/**
 * Contorno para uma falha do React embutido no Next 16.2: se um trecho da resposta chega enquanto a
 * tela está sendo desenhada, o aviso se perde (`pingSuspendedRoot`) e a transição fica parada — os dados
 * novos chegam, mas a página não troca depois de `router.refresh()`, de uma ação ou de um link para a
 * própria página. Qualquer atualização de estado religa a transição; aqui ela é disparada quando uma
 * resposta do próprio site termina. Remover ao atualizar para o Next 16.3 ou mais novo (já corrigido lá).
 */
const NUDGES_MS = [50, 400];

export function StalledTransitionGuard() {
  const [, nudge] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (typeof PerformanceObserver === "undefined") return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const observer = new PerformanceObserver((list) => {
      const navigated = list.getEntries().some((entry) => (entry as PerformanceResourceTiming).initiatorType === "fetch" && entry.name.startsWith(window.location.origin));
      if (!navigated) return;
      timers.forEach(clearTimeout);
      timers.clear();
      for (const ms of NUDGES_MS) timers.add(setTimeout(nudge, ms));
    });
    observer.observe({ type: "resource" });
    return () => { observer.disconnect(); timers.forEach(clearTimeout); };
  }, []);
  return null;
}
