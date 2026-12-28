/**
 * Regras dos formulários de acesso (login, cadastro, boas-vindas e senha) para avisar no campo antes
 * de enviar. São as mesmas da API, que continua conferindo tudo de novo.
 */
export const PASSWORD_MIN = 6;

export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

/**
 * Formata enquanto a pessoa digita: até 11 números, CPF; mais que isso ou com letras, CNPJ (inclusive
 * o alfanumérico). A API aceita com ou sem pontuação.
 */
export function maskTaxDocument(value: string): string {
  const doc = value.replace(/[^0-9a-z]/gi, "").toUpperCase().slice(0, 14);
  const isCpf = /^\d{0,11}$/.test(doc);
  const cuts: [number, string][] = isCpf ? [[3, "."], [6, "."], [9, "-"]] : [[2, "."], [5, "."], [8, "/"], [12, "-"]];
  let out = "";
  for (let i = 0; i < doc.length; i++) {
    const cut = cuts.find(([at]) => at === i);
    out += (cut ? cut[1] : "") + doc[i];
  }
  return out;
}
