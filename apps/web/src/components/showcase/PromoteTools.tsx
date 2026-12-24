"use client";

import { useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { Check, Copy, Download, OpenNewWindow, Plus, Trash2 } from "@/components/icons";
import { authFetch } from "@/lib/browser-token";
import { getPublicApiUrl } from "@/lib/public-api";
import { showcaseUrl, type ShowcaseCampaign } from "@/lib/showcase-api";
import styles from "./ShowcaseEditor.module.css";

/** Quadradinhos do QR Code, com correção média (aguenta impressão e um pouco de sujeira). */
function qrMatrix(text: string): boolean[][] {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => code.isDark(y, x)));
}
const MARGIN = 4;

function downloadPng(matrix: boolean[][], name: string) {
  const total = matrix.length + MARGIN * 2;
  const cell = Math.ceil(1024 / total);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = total * cell;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000";
  matrix.forEach((row, y) => row.forEach((dark, x) => { if (dark) context.fillRect((x + MARGIN) * cell, (y + MARGIN) * cell, cell, cell); }));
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${name}.png`;
  link.click();
}

/** Link para divulgar, QR Code e campanhas: cada campanha é o mesmo endereço com um código. */
export function PromoteTools({ token, origin, path, locked, campaigns, onCampaigns }: {
  token: string;
  origin: string;
  path: string;
  locked: boolean;
  campaigns: ShowcaseCampaign[];
  onCampaigns: (campaigns: ShowcaseCampaign[]) => void;
}) {
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const campaign = campaigns.find((item) => item.code === selected);
  const url = showcaseUrl(origin, path, campaign?.code);
  const matrix = useMemo(() => qrMatrix(url), [url]);
  const size = matrix.length + MARGIN * 2;

  async function send(method: "POST" | "DELETE", code?: string) {
    setBusy(true);
    setError("");
    const response = await authFetch(`${getPublicApiUrl()}/organizations/showcase/campaigns${code ? `/${code}` : ""}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(code ? {} : { "Content-Type": "application/json" }) },
      body: code ? undefined : JSON.stringify({ name }),
    }).catch(() => null);
    const body = response?.status === 204 ? null : await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) return setError(body?.error ?? "Não foi possível concluir. Tente de novo.");
    if (code) return onCampaigns(campaigns.filter((item) => item.code !== code));
    onCampaigns([body as ShowcaseCampaign, ...campaigns]);
    setSelected((body as ShowcaseCampaign).code);
    setName("");
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { setCopied(false); }
  }

  return <>
    <div className={styles.field}>
      <span className={styles.label} id="share-label">Link e QR Code</span>
      {campaigns.length > 0 && <select className={styles.input} aria-labelledby="share-label" value={campaign?.code ?? ""} onChange={(e) => setSelected(e.target.value)}>
        <option value="">Link principal</option>
        {campaigns.map((item) => <option key={item.code} value={item.code}>Campanha: {item.name}</option>)}
      </select>}
      <code className={styles.url}>{url}</code>
      <span className={styles.inline}>
        <button type="button" className={styles.secondary} onClick={() => void copy()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copiado!" : "Copiar link"}</button>
        {/* Sem o código da campanha: abrir daqui não conta como visita dela. */}
        <a className={styles.secondary} href={path} target="_blank" rel="noopener noreferrer"><OpenNewWindow size={16} />Abrir página publicada</a>
      </span>
      <div className={styles.qr}>
        <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`QR Code de ${url}`} shapeRendering="crispEdges">
          <rect width={size} height={size} fill="#fff" />
          <path fill="#000" d={matrix.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x + MARGIN} ${y + MARGIN}h1v1h-1z`] : []))).join("")} />
        </svg>
        <span>
          <span className={styles.hint}>Para placas, cartões e panfletos.</span>
          <button type="button" className={styles.secondary} onClick={() => downloadPng(matrix, `qr-vitrine${campaign ? `-${campaign.code}` : ""}`)}><Download size={16} />Baixar QR Code</button>
        </span>
      </div>
      {!locked && <span className={styles.hint}>O endereço curto passa a valer quando a vitrine for publicada com ele. Espere para imprimir o QR Code.</span>}
    </div>

    <div className={styles.field}>
      <label className={styles.label} htmlFor="campaign-name">Campanhas</label>
      <span className={styles.hint}>Crie um link para cada lugar em que divulgar (Instagram, placa, panfleto) e veja qual traz mais gente.</span>
      <span className={styles.inline}>
        <input id="campaign-name" className={styles.input} maxLength={60} placeholder="Ex.: Instagram de janeiro" value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (name.trim().length > 1 && !busy) void send("POST"); } }} />
        <button type="button" className={styles.secondary} disabled={busy || name.trim().length < 2} onClick={() => void send("POST")}><Plus size={16} />Criar</button>
      </span>
      {error && <p className={styles.fieldError} role="alert">{error}</p>}
      {campaigns.length > 0 && <ul className={styles.campaigns}>{campaigns.map((item) => (
        <li key={item.code}>
          <span><strong>{item.name}</strong><small>{item.views} {item.views === 1 ? "visita" : "visitas"} · {item.whatsappClicks} no WhatsApp · {item.forms} {item.forms === 1 ? "formulário" : "formulários"}</small></span>
          <button type="button" className={styles.ghost} disabled={busy} aria-label={`Remover a campanha ${item.name} e os números dela`} onClick={() => { if (window.confirm(`Remover “${item.name}” e os números dela? O link continua abrindo a vitrine.`)) void send("DELETE", item.code); }}><Trash2 size={16} /></button>
        </li>
      ))}</ul>}
    </div>
  </>;
}
