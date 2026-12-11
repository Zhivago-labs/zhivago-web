"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getPublicApiUrl } from "@/lib/public-api";
import { thumbnailImgProps } from "@/lib/images";
import { VISIT_PERIOD_OPTIONS, type PublicInterestForm } from "@/lib/interest-forms";
import styles from "./PublicInterestForm.module.css";

type Load =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; form: PublicInterestForm }
  | { kind: "sent"; organization: string };

const OPERATION: Record<string, string> = { SALE: "Venda", MONTHLY_RENT: "Aluguel", DAILY_RENT: "Temporada" };
const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const priceSuffix: Record<string, string> = { MONTHLY_RENT: " / mês", DAILY_RENT: " / noite" };

/** Dia de hoje e +90 em Brasília, no formato do <input type="date">. */
function dateBounds() {
  const fmt = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const now = new Date();
  return { min: fmt(now), max: fmt(new Date(now.getTime() + 90 * 86_400_000)) };
}

const CLOSED_TEXT: Record<string, { title: string; text: string }> = {
  RECEIVED: { title: "Esta ficha já foi enviada.", text: "A imobiliária já recebeu os dados e vai continuar o atendimento com você." },
  CANCELED: { title: "Este link foi cancelado.", text: "Fale com a imobiliária para receber um novo link, se ainda tiver interesse." },
  EXPIRED: { title: "Este link venceu.", text: "Fale com a imobiliária para receber um novo link, se ainda tiver interesse." },
  UNAVAILABLE: { title: "Este imóvel não está mais disponível.", text: "Fale com a imobiliária para conhecer outras opções." },
};

export function PublicInterestFormView({ token }: { token: string }) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bounds] = useState(dateBounds);
  const url = `${getPublicApiUrl()}/public/interest-forms/${encodeURIComponent(token)}`;

  useEffect(() => {
    let alive = true;
    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!alive) return;
        if (res.status === 404) setLoad({ kind: "error", message: "Ficha não encontrada. Confira se o link está completo." });
        else if (!res.ok || !data) setLoad({ kind: "error", message: res.status === 429 ? "Muitas tentativas. Aguarde alguns minutos e abra o link de novo." : "Não foi possível abrir a ficha agora. Tente de novo." });
        else setLoad({ kind: "loaded", form: data as PublicInterestForm });
      })
      .catch(() => alive && setLoad({ kind: "error", message: "Sem conexão. Verifique a internet e tente de novo." }));
    return () => { alive = false; };
  }, [url]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || load.kind !== "loaded") return;
    const fd = new FormData(event.currentTarget);
    setSending(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(fd.get("name") ?? ""),
          phone: String(fd.get("phone") ?? ""),
          email: String(fd.get("email") ?? "") || null,
          visitDate: String(fd.get("visitDate") ?? "") || null,
          visitPeriod: String(fd.get("visitPeriod") ?? "") || null,
          message: String(fd.get("message") ?? "") || null,
          consent: fd.get("consent") === "on",
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) return setLoad({ kind: "sent", organization: load.form.organization.name });
      // Já enviada / vencida / cancelada no meio do caminho: mostra o motivo no lugar do formulário.
      if (data?.state && data.state in CLOSED_TEXT) return setLoad({ kind: "loaded", form: { state: data.state, organization: load.form.organization } });
      setError(res.status === 429 ? "Muitas tentativas. Aguarde alguns minutos e tente de novo." : typeof data?.error === "string" ? data.error : "Não foi possível enviar. Tente de novo.");
    } catch {
      setError("Sem conexão. Seus dados não foram enviados; tente de novo.");
    } finally {
      setSending(false);
    }
  }

  if (load.kind === "loading") {
    return <main className={styles.page}><div className={styles.card} aria-busy="true"><p className={styles.muted}>Abrindo a ficha…</p></div></main>;
  }
  if (load.kind === "error") {
    return <main className={styles.page}><div className={styles.card} role="alert"><h1 className={styles.title}>Não foi possível abrir</h1><p className={styles.muted}>{load.message}</p></div></main>;
  }
  if (load.kind === "sent") {
    return (
      <main className={styles.page}>
        <div className={styles.card} role="status">
          <span className={styles.done} aria-hidden="true">✓</span>
          <h1 className={styles.title}>Recebemos seus dados para o atendimento deste imóvel.</h1>
          <p className={styles.muted}>{load.organization} vai continuar a conversa com você em breve.</p>
        </div>
      </main>
    );
  }

  const form = load.form;
  const head = (
    <div className={styles.org}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {form.organization.logo ? <img src={form.organization.logo} alt="" width={40} height={40} /> : <span aria-hidden="true">{form.organization.name.slice(0, 1).toUpperCase()}</span>}
      <strong>{form.organization.name}</strong>
    </div>
  );
  if (form.state !== "PENDING") {
    const closed = CLOSED_TEXT[form.state];
    return <main className={styles.page}><div className={styles.card}>{head}<h1 className={styles.title}>{closed.title}</h1><p className={styles.muted}>{closed.text}</p></div></main>;
  }

  const l = form.listing;
  const place = [l.bairro, l.cidade && `${l.cidade}${l.uf ? ` - ${l.uf}` : ""}`].filter(Boolean).join(", ");
  const facts = [
    l.bedrooms > 0 && `${l.bedrooms} quarto${l.bedrooms > 1 ? "s" : ""}`,
    l.bathrooms > 0 && `${l.bathrooms} banheiro${l.bathrooms > 1 ? "s" : ""}`,
    l.parking > 0 && `${l.parking} vaga${l.parking > 1 ? "s" : ""}`,
    l.privateArea && `${l.privateArea} m²`,
  ].filter(Boolean).join(" · ");

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        {head}
        <p className={styles.lead}>Confira o imóvel e informe seus dados para continuar o atendimento.</p>
        <section className={styles.listing} aria-label="Imóvel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...thumbnailImgProps(l.image ?? undefined)} alt={`Foto de ${l.name}`} className={styles.photo} />
          <div>
            <span className={styles.kind}>{OPERATION[l.operationType] ?? ""}</span>
            <h1 className={styles.listingName}>{l.name}</h1>
            {place && <p className={styles.muted}>{place}</p>}
            {facts && <p className={styles.muted}>{facts}</p>}
            <p className={styles.price}>{brl(l.price)}{priceSuffix[l.operationType] ?? ""}</p>
            <Link href={`/imovel/${l.id}`} target="_blank" className={styles.link}>Ver anúncio completo</Link>
          </div>
        </section>

        <form className={styles.form} onSubmit={submit}>
          <label className={styles.field}>Seu nome
            <input name="name" required minLength={2} maxLength={120} defaultValue={form.contactName ?? ""} autoComplete="name" />
          </label>
          <label className={styles.field}>WhatsApp / telefone com DDD
            <input name="phone" type="tel" inputMode="tel" required maxLength={30} placeholder="(31) 99999-0000" autoComplete="tel" />
          </label>
          <label className={styles.field}>E-mail (opcional)
            <input name="email" type="email" maxLength={160} autoComplete="email" />
          </label>
          {form.askVisit && (
            <fieldset className={styles.visit}>
              <legend>Quando você prefere visitar? (opcional)</legend>
              <label className={styles.field}>Dia
                <input name="visitDate" type="date" min={bounds.min} max={bounds.max} />
              </label>
              <label className={styles.field}>Período
                <select name="visitPeriod" defaultValue="">
                  <option value="">Sem preferência</option>
                  {VISIT_PERIOD_OPTIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </label>
            </fieldset>
          )}
          <label className={styles.field}>Quer dizer algo à imobiliária? (opcional)
            <textarea name="message" maxLength={500} rows={3} />
          </label>
          <label className={styles.consent}>
            <input type="checkbox" name="consent" required />
            <span>
              Autorizo {form.organization.name} a usar estes dados para me atender sobre este imóvel, conforme a{" "}
              <Link href="/privacidade" target="_blank">Política de Privacidade</Link>.
            </span>
          </label>
          <span aria-live="polite">{error && <span className={styles.error}>{error}</span>}</span>
          <button type="submit" className={styles.submit} disabled={sending}>{sending ? "Enviando…" : "Enviar"}</button>
        </form>
      </div>
    </main>
  );
}
