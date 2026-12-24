"use client";
import { createContext, useContext } from "react";

/**
 * Papel e empresa de quem está logado, só para o esqueleto reservar o mesmo espaço da página (ex.: corretor não
 * vê as abas da equipe). Não decide permissão: isso continua na API e em cada página.
 */
export const WorkspaceRoleContext = createContext<{ role: string; company: string } | null>(null);

export function useWorkspaceRole() {
  const { role, company } = useContext(WorkspaceRoleContext) ?? { role: "BROKER", company: "imobiliária" };
  return {
    company,
    orgWide: ["OWNER", "ADMIN", "MANAGER", "ASSISTANT"].includes(role),
    manages: ["OWNER", "ADMIN", "MANAGER"].includes(role),
    admin: ["OWNER", "ADMIN"].includes(role),
    canCreate: ["OWNER", "ADMIN", "BROKER"].includes(role),
    assistant: role === "ASSISTANT",
  };
}
