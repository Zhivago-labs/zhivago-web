"use client";

import { useState } from "react";
import { youtubeId } from "@/lib/showcase-api";
import styles from "./ShowcaseEditor.module.css";

/** Link do YouTube: guarda só o código do vídeo. Link de outro site fica no campo, com o aviso. */
export function YoutubeField({ value, onChange, hint, label = "Link do YouTube" }: { value: string | null; onChange: (id: string | null) => void; hint: string; label?: string }) {
  const [text, setText] = useState("");
  // Se o valor mudou por fora (desfazer, versão restaurada), o campo acompanha.
  const shown = youtubeId(text) === value ? text : value ? `https://youtu.be/${value}` : "";
  const invalid = !!shown.trim() && !youtubeId(shown);
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <input className={styles.input} type="url" inputMode="url" maxLength={300} placeholder="https://www.youtube.com/watch?v=…" value={shown} aria-invalid={invalid}
        onChange={(e) => { setText(e.target.value); onChange(youtubeId(e.target.value)); }} />
      {invalid
        ? <span className={styles.fieldError} role="alert">Cole o link de um vídeo do YouTube. Outros sites não são aceitos.</span>
        : <span className={styles.hint}>{hint}</span>}
    </label>
  );
}
