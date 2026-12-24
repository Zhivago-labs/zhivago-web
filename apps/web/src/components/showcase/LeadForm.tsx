"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { Check } from "@/components/icons";
import { getPublicApiUrl } from "@/lib/public-api";
import { currentCampaign } from "./track";
import styles from "./Blocks.module.css";

/** “Encontre meu imóvel”: vira um contato no CRM da imobiliária. Só envia com a autorização marcada. */
export function LeadForm({ organizationId, consent }: { organizationId: string; consent: string }) {
  const uid = useId();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<{ message: string; field: string | null } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending") return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim() || null;
    const digits = (name: string) => Number(String(form.get(name) ?? "").replace(/,\d{0,2}$/, "").replace(/\D/g, "")) || null;
    setState("sending");
    setError(null);
    const response = await fetch(`${getPublicApiUrl()}/public/showcases/${organizationId}/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: text("name") ?? "", phone: text("phone") ?? "", email: text("email"), modality: text("modality"), propertyType: text("propertyType"),
        region: text("region"), bedrooms: digits("bedrooms"), maxPrice: digits("maxPrice"), message: text("message"),
        consent: form.get("consent") === "on", website: String(form.get("website") ?? ""), campaign: currentCampaign(organizationId),
      }),
    }).catch(() => null);
    if (response?.ok) return setState("sent");
    const body = await response?.json().catch(() => null);
    setState("idle");
    setError({
      message: response?.status === 429
        ? "Muitas tentativas. Aguarde alguns minutos ou use os contatos da página."
        : body?.error ?? "Sem conexão. Seus dados continuam aqui; tente de novo.",
      field: body?.field ?? null,
    });
  }

  if (state === "sent") return <p className={styles.formDone} role="status"><Check size={20} aria-hidden="true" />Recebemos seu pedido! A imobiliária vai entrar em contato com você.</p>;

  const field = (name: string) => ({ id: `${uid}-${name}`, name, "aria-invalid": error?.field === name || undefined });
  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)}>
      <label>Nome<input {...field("name")} required minLength={2} maxLength={120} autoComplete="name" /></label>
      <label>Telefone com DDD<input {...field("phone")} required type="tel" inputMode="tel" maxLength={30} autoComplete="tel-national" /></label>
      <label>E-mail (opcional)<input {...field("email")} type="email" maxLength={160} autoComplete="email" /></label>
      <label>O que você procura<select {...field("modality")} defaultValue=""><option value="">Ainda não sei</option><option value="venda">Comprar</option><option value="aluguel">Alugar</option><option value="temporada">Temporada</option></select></label>
      <label>Tipo<select {...field("propertyType")} defaultValue=""><option value="">Casa ou apartamento</option><option value="casa">Casa</option><option value="apartamento">Apartamento</option></select></label>
      <label>Bairro ou cidade<input {...field("region")} maxLength={120} /></label>
      <label>Quartos<select {...field("bedrooms")} defaultValue=""><option value="">Qualquer</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} ou mais</option>)}</select></label>
      <label>Valor máximo (R$)<input {...field("maxPrice")} inputMode="numeric" maxLength={14} placeholder="Ex.: 500.000" /></label>
      <label className={styles.wide}>Mensagem (opcional)<textarea {...field("message")} rows={3} maxLength={500} /></label>
      {/* Armadilha para robôs: fora da tela, do teclado e dos leitores. */}
      <label className={styles.trap} aria-hidden="true">Site<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className={`${styles.wide} ${styles.consent}`}><input {...field("consent")} type="checkbox" required /><span>{consent} <Link href="/privacidade" target="_blank">Política de privacidade</Link></span></label>
      {error && <p className={`${styles.wide} ${styles.formError}`} role="alert">{error.message}</p>}
      <button type="submit" className={styles.cta} disabled={state === "sending"}>{state === "sending" ? "Enviando…" : "Enviar pedido"}</button>
    </form>
  );
}
