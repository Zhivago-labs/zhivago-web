import contract from "./contract.json";

/**
 * Contrato com a API (ver `GET /contract` e `hotelapp/apps/server/src/lib/api-contract.ts`). O site é
 * a referência para o app: as regras de modalidade, preço, datas e sessão que o site aplica vêm
 * daqui, e `npm run check:contract` confere que batem com as da API publicada.
 */
export const CLIENT_CONTRACT_VERSION = contract.version;
export type Modality = (typeof contract.modalities)[number];
export const CONTRACT_MODALITIES: readonly Modality[] = contract.modalities;
export const STAY_RULES = contract.stay;

export function modalityOf(operationType: string | null | undefined): Modality | undefined {
  return CONTRACT_MODALITIES.find((m) => m.operationType === operationType);
}
