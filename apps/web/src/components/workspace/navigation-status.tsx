"use client";
import { useEffect, useId, useSyncExternalStore } from "react";
import { useLinkStatus } from "next/link";
import { useFormStatus } from "react-dom";

/**
 * Estado de navegação do CRM. Links, formulários e esqueletos avisam aqui quando estão esperando; a
 * casca (WorkspaceShell) mostra UMA barra fina e UM aviso para leitor de tela, sempre montados.
 * O aviso falado espera um pouco: navegação rápida não gera ruído.
 */
const ANNOUNCE_AFTER_MS = 600;
type Snapshot = { bar: boolean; message: string };
const IDLE: Snapshot = { bar: false, message: "" };
const waiting = new Map<string, { bar: boolean; message: string }>();
const listeners = new Set<() => void>();
let snapshot = IDLE;
let timer: ReturnType<typeof setTimeout> | undefined;

function publish(next: Snapshot) {
  if (next.bar === snapshot.bar && next.message === snapshot.message) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function update() {
  const entries = [...waiting.values()];
  clearTimeout(timer);
  if (!entries.length) return publish(IDLE);
  // Quem começou por último é o destino que vale (cliques seguidos).
  const { message } = entries[entries.length - 1]!;
  publish({ bar: entries.some((entry) => entry.bar), message: snapshot.message && message });
  timer = setTimeout(() => publish({ ...snapshot, message }), ANNOUNCE_AFTER_MS);
}

function useWaiting(active: boolean, bar: boolean, message: string) {
  const id = useId();
  useEffect(() => {
    if (!active) return;
    waiting.set(id, { bar, message });
    update();
    return () => { waiting.delete(id); update(); };
  }, [id, active, bar, message]);
}

/** Dentro de um <Link>: liga a barra enquanto o destino não abre. Não ocupa espaço. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  useWaiting(pending, true, "Carregando…");
  return pending ? <span hidden data-pending /> : null;
}

/** Dentro de um <Form> do Next: mesma barra para filtros enviados por botão. */
export function FormPending() {
  const { pending } = useFormStatus();
  useWaiting(pending, true, "Atualizando os resultados…");
  return null;
}

/** Dentro de um esqueleto: só o aviso falado (o esqueleto já é o aviso visual). */
export function RouteLoading({ label }: { label: string }) {
  useWaiting(true, false, `Carregando ${label}…`);
  return null;
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function useNavigationStatus() {
  return useSyncExternalStore(subscribe, () => snapshot, () => IDLE);
}
