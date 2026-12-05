"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useChatSocket } from "@/components/chat/ChatSocketProvider";
import { getPublicApiUrl } from "@/lib/public-api";
import { Pencil, AlertCircle } from "@/components/icons";
import styles from "./BookingChangePanel.module.css";
import { authFetch } from "@/lib/browser-token";

/** Proposta de alteração de reserva confirmada, como a API devolve (BookingChange). */
export interface BookingChangeData {
  id: string;
  proposedBySide: "GUEST" | "LISTING";
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN" | "CANCELLED";
  fromStartDate: string;
  fromEndDate: string;
  fromTotal: number | null;
  toStartDate: string;
  toEndDate: string;
  toTotal: number;
  reason: string | null;
  createdAt: string;
  decidedAt: string | null;
}

const STATUS_LABEL: Record<BookingChangeData["status"], string> = {
  PENDING: "Aguardando resposta",
  ACCEPTED: "Aceita",
  REJECTED: "Recusada",
  WITHDRAWN: "Retirada",
  CANCELLED: "Encerrada",
};

const fmtDate = (value: string) => new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ymd = (value: string) => value.slice(0, 10);

function ChangeSummary({ change }: { change: BookingChangeData }) {
  const datesChanged = ymd(change.fromStartDate) !== ymd(change.toStartDate) || ymd(change.fromEndDate) !== ymd(change.toEndDate);
  const valueChanged = change.fromTotal === null || Math.round(change.fromTotal * 100) !== Math.round(change.toTotal * 100);
  return (
    <ul className={styles.summary}>
      {datesChanged && (
        <li>
          <span>Datas</span>
          <s>{fmtDate(change.fromStartDate)} a {fmtDate(change.fromEndDate)}</s> → <strong>{fmtDate(change.toStartDate)} a {fmtDate(change.toEndDate)}</strong>
        </li>
      )}
      {valueChanged && (
        <li>
          <span>Valor total</span>
          {change.fromTotal !== null && <s>{brl(change.fromTotal)}</s>} → <strong>{brl(change.toTotal)}</strong>
        </li>
      )}
      {!valueChanged && <li><span>Valor total</span>{brl(change.toTotal)} (sem mudança)</li>}
      {change.reason && <li><span>Motivo</span>“{change.reason}”</li>}
    </ul>
  );
}

/**
 * Alteração de reserva confirmada (datas e/ou valor): um lado propõe e só vale depois que o outro
 * aceita. Usado em "Minhas reservas" (hóspede) e nas reservas recebidas (anfitrião/imobiliária).
 */
export function BookingChangePanel({
  bookingId, side, phase, startDate, endDate, pendingChange, readOnly = false,
}: {
  bookingId: string;
  side: "GUEST" | "LISTING";
  phase: string;
  startDate: string;
  endDate: string;
  pendingChange: BookingChangeData | null | undefined;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const { token } = useChatSocket();
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<BookingChangeData[] | null>(null);
  const [form, setForm] = useState({ startDate: ymd(startDate), endDate: ymd(endDate), total: "", reason: "" });

  // Check-in já chegou (meia-noite de Brasília): só a saída pode mudar. Calculado ao abrir o formulário.
  const [started, setStarted] = useState(false);
  const mineProposal = pendingChange && pendingChange.proposedBySide === side;
  const otherSide = side === "GUEST" ? "o anfitrião" : "o hóspede";

  async function send(method: "POST" | "PATCH", path: string, body?: unknown) {
    if (!token) { setError("Sessão expirada. Entre de novo."); return false; }
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch(`${getPublicApiUrl()}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const err = data?.error;
        setError(Array.isArray(err) ? err[0]?.message : typeof err === "string" ? err : "Não foi possível concluir. Tente de novo.");
        return false;
      }
      setHistory(null);
      router.refresh();
      return true;
    } catch {
      setError("Erro ao se conectar com o servidor.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function propose(e: React.FormEvent) {
    e.preventDefault();
    const total = form.total.trim() ? Number(form.total.replace(/\./g, "").replace(",", ".")) : undefined;
    if (total !== undefined && !(total > 0)) { setError("Informe um valor válido ou deixe em branco para calcular pela diária."); return; }
    const done = await send("POST", `/bookings/${bookingId}/changes`, {
      ...(form.startDate !== ymd(startDate) ? { startDate: form.startDate } : {}),
      ...(form.endDate !== ymd(endDate) ? { endDate: form.endDate } : {}),
      ...(total !== undefined ? { total } : {}),
      ...(form.reason.trim() ? { reason: form.reason.trim() } : {}),
    });
    if (done) setFormOpen(false);
  }

  async function toggleHistory() {
    if (history) { setHistory(null); return; }
    if (!token) return;
    const res = await authFetch(`${getPublicApiUrl()}/bookings/${bookingId}/changes`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    setHistory(res?.ok ? await res.json() : []);
  }

  const canPropose = !readOnly && phase === "CONFIRMED" && !pendingChange;
  if (!pendingChange && !canPropose && phase !== "CONFIRMED") return null;

  return (
    <div className={styles.panel}>
      {pendingChange && (
        <div className={styles.pending} role="status">
          <p className={styles.pendingTitle}>
            {mineProposal ? "Você propôs uma alteração — aguardando resposta de " + otherSide : `${side === "GUEST" ? "O anfitrião" : "O hóspede"} propôs uma alteração`}
          </p>
          <ChangeSummary change={pendingChange} />
          {!readOnly && (
            <div className={styles.actions}>
              {mineProposal ? (
                <button type="button" className={styles.secondary} disabled={busy} onClick={() => send("PATCH", `/booking-changes/${pendingChange.id}/withdraw`)}>
                  Retirar proposta
                </button>
              ) : (
                <>
                  <button type="button" className={styles.primary} disabled={busy}
                    onClick={() => { if (confirm("Aceitar a alteração? A reserva passa a valer com as novas datas e valor.")) void send("PATCH", `/booking-changes/${pendingChange.id}/accept`); }}>
                    Aceitar alteração
                  </button>
                  <button type="button" className={styles.secondary} disabled={busy} onClick={() => send("PATCH", `/booking-changes/${pendingChange.id}/reject`)}>
                    Recusar
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {canPropose && !formOpen && (
        <button type="button" className={styles.openButton} onClick={() => { setStarted(Date.now() >= new Date(startDate).getTime() + 3 * 60 * 60 * 1000); setFormOpen(true); setError(null); }}>
          <Pencil size={14} /> Propor alteração (datas ou valor)
        </button>
      )}

      {canPropose && formOpen && (
        <form className={styles.form} onSubmit={propose}>
          <p className={styles.hint}>A alteração só vale depois que {otherSide} aceitar. Deixe o valor em branco para calcular pela diária da reserva.</p>
          <div className={styles.fields}>
            <label>Entrada
              <input type="date" value={form.startDate} disabled={started} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
            </label>
            <label>Saída
              <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
            </label>
            <label>Novo valor total (R$)
              <input type="text" inputMode="decimal" placeholder="Calcular pela diária" value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} />
            </label>
          </div>
          {started && <p className={styles.hint}>A estadia já começou: só a saída pode mudar.</p>}
          <label className={styles.reason}>Motivo (opcional)
            <input type="text" maxLength={500} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Ex.: vamos ficar mais duas noites" />
          </label>
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Enviando…" : "Enviar proposta"}</button>
            <button type="button" className={styles.secondary} disabled={busy} onClick={() => { setFormOpen(false); setError(null); }}>Cancelar</button>
          </div>
        </form>
      )}

      {error && <p className={styles.error} role="alert"><AlertCircle size={14} /> {error}</p>}

      <button type="button" className={styles.historyToggle} onClick={toggleHistory}>
        {history ? "Ocultar histórico de alterações" : "Ver histórico de alterações"}
      </button>
      {history && (
        history.length === 0 ? <p className={styles.hint}>Nenhuma alteração proposta nesta reserva.</p> : (
          <ol className={styles.history}>
            {history.map((c) => (
              <li key={c.id}>
                <p><strong>{STATUS_LABEL[c.status]}</strong> · proposta {c.proposedBySide === side ? "sua" : `d${side === "GUEST" ? "o anfitrião" : "o hóspede"}`} em {fmtDate(c.createdAt)}</p>
                <ChangeSummary change={c} />
              </li>
            ))}
          </ol>
        )
      )}
    </div>
  );
}
