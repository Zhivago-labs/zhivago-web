const actions: Record<string, string> = {
  BOOKING_FORCE_CANCEL: "Reserva cancelada",
  CONVERSATION_VIEW: "Conversa denunciada aberta pela moderação",
  LISTING_APPROVE: "Anúncio aprovado",
  LISTING_PENDING: "Anúncio devolvido à fila",
  LISTING_REJECT: "Anúncio rejeitado",
  LISTING_REMOVE: "Anúncio retirado do catálogo",
  LISTING_DELETE: "Anúncio excluído",
  LISTING_ORG_APPROVED: "Anúncio aprovado pela imobiliária",
  LISTING_ORG_REJECTED: "Anúncio rejeitado pela imobiliária",
  MASS_NOTIFICATION: "Comunicado processado",
  ORG_VERIFY: "Verificação de organização alterada",
  REPORT_DISMISS: "Denúncia de conversa descartada",
  REPORT_RESOLVE: "Denúncia de conversa procedente",
  REVIEW_DELETE: "Avaliação excluída",
  USER_ROLE_CHANGE: "Permissão de usuário alterada",
  USER_STATUS_CHANGE: "Status de conta alterado",
  USER_VERIFY: "Verificação de conta alterada",
};

export const auditTargets = [
  { value: "", label: "Todas" },
  { value: "LISTING", label: "Anúncios" },
  { value: "USER", label: "Contas" },
  { value: "ORGANIZATION", label: "Organizações" },
  { value: "BOOKING", label: "Reservas" },
  { value: "REVIEW", label: "Avaliações" },
  { value: "CONVERSATION", label: "Conversas" },
  { value: "BROADCAST", label: "Comunicados" },
] as const;

export function auditAction(action: string) {
  return Object.hasOwn(actions, action) ? actions[action] : action;
}
