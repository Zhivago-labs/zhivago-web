"use client";

import { useState } from "react";
import { INVALID_DOCUMENT_MESSAGE, isValidTaxDocument } from "@/lib/tax-document";
import styles from "./AuthForm.module.css";

/**
 * CNPJ (ou CPF) da imobiliária. Documento inválido segura o envio no próprio navegador (validação
 * nativa do campo), então o resto do formulário não se perde; a API confere de novo.
 */
export function TaxDocumentField() {
  const [value, setValue] = useState("");
  const [touched, setTouched] = useState(false);
  const invalid = value.trim() !== "" && !isValidTaxDocument(value);
  const showError = invalid && touched;

  return (
    <div className={styles.airbnbInputField}>
      <label htmlFor="document" className={styles.airbnbLabel}>CNPJ (ou CPF)</label>
      <input
        ref={(el) => el?.setCustomValidity(invalid ? INVALID_DOCUMENT_MESSAGE : "")}
        id="document"
        name="document"
        type="text"
        autoComplete="off"
        placeholder="00.000.000/0000-00"
        required
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => setTouched(true)}
        onInvalid={() => setTouched(true)}
        aria-invalid={showError || undefined}
        aria-describedby={showError ? "document-error" : undefined}
        className={styles.airbnbInput}
      />
      {showError && <p id="document-error" className={styles.fieldError} role="alert">{INVALID_DOCUMENT_MESSAGE}</p>}
    </div>
  );
}
