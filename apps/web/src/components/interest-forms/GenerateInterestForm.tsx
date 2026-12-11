"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createInterestFormAction } from "@/lib/actions/interest-forms";
import { interestFormMessage, interestFormUrl, interestFormWhatsAppHref, type InterestFormItem } from "@/lib/interest-forms";
import { Xmark } from "@/components/icons";
import styles from "@/components/dashboard/LeadControls.module.css";
import own from "./InterestForms.module.css";

type Option = { id: string; name: string };

/**
 * Gerar uma ficha de interesse: escolhe o imóvel (e, se quiser, anota o nome e o telefone para
 * reconhecer na lista). Depois mostra o link para copiar ou abrir direto no WhatsApp, que funciona
 * no celular e no WhatsApp Web.
 */
export function GenerateInterestForm({
  listings,
  trigger,
  triggerClassName,
  initialListingId,
  openOnMount = false,
}: {
  listings: Option[];
  trigger: React.ReactNode;
  triggerClassName?: string;
  initialListingId?: string;
  openOnMount?: boolean;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ form: InterestFormItem; url: string; message: string } | null>(null);
  const [copied, setCopied] = useState<"link" | "message" | null>(null);

  useEffect(() => {
    if (openOnMount) dialogRef.current?.showModal();
  }, [openOnMount]);

  const open = () => {
    setError(null);
    setCreated(null);
    setCopied(null);
    dialogRef.current?.showModal();
  };
  // Fechar (botão, Esc ou "Fechar") passa pelo onClose do <dialog>, que atualiza a lista.
  const close = () => dialogRef.current?.close();

  const submit = (formData: FormData) => {
    setError(null);
    const listingId = String(formData.get("listingId") ?? "");
    const contactName = String(formData.get("contactName") ?? "").trim();
    startTransition(async () => {
      const result = await createInterestFormAction({
        listingId,
        contactName,
        contactPhone: String(formData.get("contactPhone") ?? ""),
        askVisit: formData.get("askVisit") === "on",
      });
      if ("error" in result) return setError(result.error);
      const url = interestFormUrl(window.location.origin, result.form.token!);
      setCreated({ form: result.form, url, message: interestFormMessage(url, result.form.listing.name, contactName) });
    });
  };

  const copy = async (what: "link" | "message") => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(what === "link" ? created.url : created.message);
      setCopied(what);
    } catch {
      setError("Não deu para copiar automaticamente. Selecione o link e copie.");
    }
  };

  return (
    <>
      <button type="button" className={triggerClassName} onClick={open}>{trigger}</button>
      <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId} onClose={() => { if (created) router.refresh(); }}>
        <div className={styles.dialogForm}>
          <div className={styles.dialogHead}>
            <h2 id={titleId}>{created ? "Ficha gerada" : "Gerar ficha de interesse"}</h2>
            <button type="button" className={styles.iconButton} onClick={close} aria-label="Fechar"><Xmark width={18} height={18} aria-hidden="true" /></button>
          </div>

          {!created ? (
            <form action={submit} className={own.stack}>
              <p className={styles.hint}>
                O cliente recebe um link com a foto e o nome do imóvel e preenche nome e contato. Quando ele enviar, o
                contato aparece em <strong>Contatos › Fora do site</strong> com você como responsável.
              </p>
              <label className={styles.field}>Imóvel (obrigatório)
                <select name="listingId" required defaultValue={initialListingId ?? ""} className={styles.select}>
                  <option value="" disabled>Escolha o imóvel</option>
                  {listings.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
              {listings.length === 0 && <p className={styles.hint}>Nenhum imóvel publicado disponível para gerar ficha.</p>}
              <label className={styles.field}>Nome do cliente (opcional)
                <input name="contactName" maxLength={120} className={styles.input} placeholder="Para reconhecer na lista" autoComplete="off" />
              </label>
              <label className={styles.field}>WhatsApp do cliente (opcional)
                <input name="contactPhone" type="tel" inputMode="tel" maxLength={30} className={styles.input} placeholder="(31) 99999-0000" autoComplete="off" />
              </label>
              <label className={own.check}>
                <input type="checkbox" name="askVisit" />
                Perguntar o melhor dia e período para visitar
              </label>
              <span aria-live="polite">{error && <span className={styles.error}>{error}</span>}</span>
              <div className={styles.row}>
                <button type="submit" className={styles.submitButton} disabled={pending || listings.length === 0}>{pending ? "Gerando…" : "Gerar link"}</button>
                <button type="button" className={styles.secondaryButton} onClick={close}>Cancelar</button>
              </div>
            </form>
          ) : (
            <div className={own.stack}>
              <p className={styles.hint}>
                Link de <strong>{created.form.listing.name}</strong>{created.form.contactName ? ` para ${created.form.contactName}` : ""}. Vale
                por 30 dias e aceita um único envio.
              </p>
              <label className={styles.field}>Link da ficha
                <input readOnly value={created.url} className={styles.input} onFocus={(e) => e.currentTarget.select()} />
              </label>
              <div className={own.actions}>
                <a
                  className={styles.submitButton}
                  href={interestFormWhatsAppHref(created.message, created.form.contactPhone)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir no WhatsApp
                </a>
                <button type="button" className={styles.secondaryButton} onClick={() => copy("message")}>{copied === "message" ? "Mensagem copiada" : "Copiar mensagem"}</button>
                <button type="button" className={styles.secondaryButton} onClick={() => copy("link")}>{copied === "link" ? "Link copiado" : "Copiar só o link"}</button>
              </div>
              <span aria-live="polite">{error && <span className={styles.error}>{error}</span>}</span>
              <p className={styles.hint}>
                “Abrir no WhatsApp” já leva a mensagem pronta{created.form.contactPhone ? " para o número informado" : "; escolha a conversa do cliente"}.
                Funciona no celular e no WhatsApp Web.
              </p>
              <div className={styles.row}>
                <button type="button" className={styles.secondaryButton} onClick={() => { setCreated(null); setCopied(null); router.refresh(); }}>Gerar outra</button>
                <button type="button" className={styles.secondaryButton} onClick={close}>Fechar</button>
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
