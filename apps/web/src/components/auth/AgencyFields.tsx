import type { ChangeEvent } from "react";
import { maskTaxDocument } from "@/lib/auth-validation";
import { INVALID_DOCUMENT_MESSAGE, isValidTaxDocument } from "@/lib/tax-document";
import { TextField, type FieldErrors } from "./AuthFields";

/** Formata no próprio campo, mantendo o cursor no lugar quando a edição é no meio do número. */
function handleDocumentChange(event: ChangeEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const caret = input.selectionStart ?? input.value.length;
  const typedBefore = input.value.slice(0, caret).replace(/[^0-9a-z]/gi, "").length;
  const masked = maskTaxDocument(input.value);
  if (masked === input.value) return;
  let position = 0;
  for (let seen = 0; position < masked.length && seen < typedBefore; position++) {
    if (/[0-9A-Z]/.test(masked[position]!)) seen++;
  }
  input.value = masked;
  input.setSelectionRange(position, position);
}

/** Dados da imobiliária, iguais no cadastro e nas boas-vindas de quem entrou com o Google. */
export function AgencyFields({ errors }: { errors: FieldErrors }) {
  return (
    <>
      <TextField name="companyName" label="Nome fantasia" autoComplete="organization" error={errors.companyName} />
      <TextField
        name="document"
        label="CNPJ ou CPF"
        placeholder="00.000.000/0000-00"
        autoComplete="off"
        onChange={handleDocumentChange}
        error={errors.document}
      />
      <TextField name="creci" label="CRECI" optional autoComplete="off" error={errors.creci} />
    </>
  );
}

export function agencyErrors(data: FormData): FieldErrors {
  const document = String(data.get("document") ?? "").trim();
  return {
    ...(!String(data.get("companyName") ?? "").trim() ? { companyName: "Digite o nome da sua imobiliária." } : {}),
    ...(!document ? { document: "Digite o CNPJ ou CPF da imobiliária." } : !isValidTaxDocument(document) ? { document: INVALID_DOCUMENT_MESSAGE } : {}),
  };
}
