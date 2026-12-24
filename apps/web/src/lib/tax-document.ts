/**
 * CPF e CNPJ: só a conferência matemática, para avisar no campo antes de enviar — quem decide é a
 * API. Cópia de `apps/server/src/lib/tax-document.ts` (hotelapp): mudou aqui, mude lá.
 * O CNPJ alfanumérico (Receita Federal, desde julho de 2026) tem letras nas 12 primeiras posições.
 */
export const INVALID_DOCUMENT_MESSAGE = "CNPJ ou CPF inválido. Confira os números digitados.";

const checkDigit = (chars: string, weights: number[]): number => {
  const rest = weights.reduce((sum, weight, i) => sum + (chars.charCodeAt(i) - 48) * weight, 0) % 11;
  return rest < 2 ? 0 : 11 - rest;
};

const CNPJ_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const CPF_WEIGHTS = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

export function isValidTaxDocument(value: string): boolean {
  const doc = value.replace(/[\s./-]/g, "").toUpperCase();
  if (/^(.)\1+$/.test(doc)) return false;
  const weights = /^\d{11}$/.test(doc) ? CPF_WEIGHTS : /^[0-9A-Z]{12}\d{2}$/.test(doc) ? CNPJ_WEIGHTS : null;
  if (!weights) return false;
  return doc.endsWith(`${checkDigit(doc, weights.slice(1))}${checkDigit(doc, weights)}`);
}
