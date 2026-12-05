/** Fila "Precisa de mim" — formato devolvido por `GET /organizations/action-queue`. */

export type ActionKind = "WAITING" | "FIRST_CONTACT" | "UNASSIGNED" | "TASK" | "VISIT" | "EXTERNAL";

export interface ActionItem {
  id: string;
  kind: ActionKind;
  name: string;
  listing: string | null;
  detail: string | null;
  at: string;
  overdue: boolean;
  sla: string | null;
  leadId: string | null;
  conversationId: string | null;
  externalContactId: string | null;
  responsible: string | null;
}

export interface ActionQueue {
  scope: "mine" | "team";
  canSwitchScope: boolean;
  canClaim: boolean;
  sections: {
    waiting: { count: number; items: ActionItem[] };
    firstContact: { count: number; items: ActionItem[] };
    unassigned: { count: number; items: ActionItem[]; visible: boolean };
    today: { count: number; items: ActionItem[] };
  };
  total: number;
  generatedAt: string;
}
